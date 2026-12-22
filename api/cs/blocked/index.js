import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireAdmin } from '../../_lib/auth.js';
import { mapDriverToKycRecord, getSignedDocUrlMap } from '../../_lib/mappers.js';
import { getReviewsMap } from '../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;
  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const personalFilter = String(req.query.personalStatus || 'ALL').toUpperCase();
    const bankFilter = String(req.query.bankStatus || 'ALL').toUpperCase();

    const [drivers, reviewsMap] = await Promise.all([
      prisma.driverProfile.findMany({
        include: {
          kyc: true,
          bank: true,
          vehicles: { orderBy: { createdAt: 'asc' } },
          documents: true,
        },
        orderBy: { updatedAt: 'desc' },
      }),
      getReviewsMap(),
    ]);

    const enrichedDrivers = drivers.map((d) => {
      const rev = reviewsMap.get(d.id);
      return {
        ...d,
        rejectionReason: rev?.rejectionReason ?? null,
        rejectionDetails: rev?.rejectionDetails ?? null,
      };
    });

    const blockedDrivers = enrichedDrivers.filter(
      (d) => d.rejectionDetails && typeof d.rejectionDetails === 'object' && d.rejectionDetails.blocked
    );

    const allDocPaths = blockedDrivers.flatMap((d) =>
      (d.documents || []).map((doc) => doc.storagePath)
    );
    const signedUrlMap = await getSignedDocUrlMap(allDocPaths);

    let items = blockedDrivers.map((d) => mapDriverToKycRecord(d, signedUrlMap));

    if (search) {
      items = items.filter((item) => {
        const crewId = (item.crewId || '').toLowerCase();
        const driverId = (item.driverId || '').toLowerCase();
        const name = (item.fullName || '').toLowerCase();
        const mobile = (item.mobile || '').toLowerCase();
        return (
          crewId.includes(search) ||
          driverId.includes(search) ||
          name.includes(search) ||
          mobile.includes(search)
        );
      });
    }

    if (personalFilter !== 'ALL') {
      items = items.filter((item) => (item.personalStatus || 'UNSUBMITTED') === personalFilter);
    }

    if (bankFilter !== 'ALL') {
      items = items.filter((item) => (item.bankStatus || 'UNSUBMITTED') === bankFilter);
    }

    return res.status(200).json({ ok: true, items });
  } catch (err) {
    console.error('[/api/cs/blocked] GET error:', err);
    return sendError(res, 500, 'Failed to load blocked accounts', err.message);
  }
}
