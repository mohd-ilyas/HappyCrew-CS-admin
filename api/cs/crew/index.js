import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireAdmin } from '../../_lib/auth.js';
import { DRIVER_FULL_INCLUDE } from '../../_lib/driverLookup.js';
import { mapDriverToCrewRow } from '../../_lib/mappers.js';
import { getReviewsMap } from '../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const [drivers, reviewsMap] = await Promise.all([
      prisma.driverProfile.findMany({
        where: {
          onboardingStatus: { not: 'draft' },
          kyc: { is: { verified: true } },
        },
        include: DRIVER_FULL_INCLUDE,
        orderBy: { createdAt: 'desc' },
      }),
      getReviewsMap(),
    ]);

    const crew = drivers
      .map((d) =>
        mapDriverToCrewRow({
          ...d,
          rejectionReason: reviewsMap[d.id]?.rejectionReason || '',
          rejectionDetails: reviewsMap[d.id]?.rejectionDetails || {},
        })
      )
      .filter((row) => row.personalStatus === 'APPROVED');

    return res.status(200).json({
      ok: true,
      crew,
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch crew list', err.message);
  }
}
