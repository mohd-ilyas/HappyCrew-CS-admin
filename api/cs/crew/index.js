import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { DRIVER_FULL_INCLUDE } from '../../_lib/driverLookup.js';
import { mapDriverToCrewRow } from '../../_lib/mappers.js';
import { getReviewsMap } from '../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const [drivers, allReferralDrivers, reviewsMap] = await Promise.all([
      prisma.driverProfile.findMany({
        where: {
          onboardingStatus: { not: 'draft' },
          kyc: {
            is: {
              OR: [{ verified: true }, { kycStatus: 'approved' }],
            },
          },
        },
        include: DRIVER_FULL_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.driverProfile.findMany({
        select: {
          id: true,
          crewId: true,
          fullName: true,
          username: true,
          mobile: true,
          referralCode: true,
        },
      }),
      getReviewsMap(),
    ]);

    const byKey = new Map();
    for (const d of allReferralDrivers) {
      if (d.crewId) byKey.set(d.crewId.trim().toLowerCase(), d);
      if (d.username) byKey.set(d.username.trim().toLowerCase(), d);
      if (d.mobile) byKey.set(d.mobile.replace(/\D/g, '').toLowerCase(), d);
    }

    const referredByDriverId = new Map();
    for (const candidate of allReferralDrivers) {
      const code = (candidate.referralCode || '').trim().toLowerCase();
      if (!code) continue;
      const referrer = byKey.get(code);
      if (!referrer || referrer.id === candidate.id) continue;
      const list = referredByDriverId.get(referrer.id) || [];
      list.push(candidate);
      referredByDriverId.set(referrer.id, list);
    }

    const referralContext = { byKey, referredByDriverId };

    return res.status(200).json({
      ok: true,
      crew: drivers.map((d) =>
        mapDriverToCrewRow(
          {
            ...d,
            rejectionReason: reviewsMap[d.id]?.rejectionReason || '',
            rejectionDetails: reviewsMap[d.id]?.rejectionDetails || {},
          },
          referralContext
        )
      ),
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch crew list', err.message);
  }
}
