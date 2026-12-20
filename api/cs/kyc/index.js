import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { DRIVER_FULL_INCLUDE } from '../../_lib/driverLookup.js';
import { mapDriverToKycRecord, resolveDocUrlsMap } from '../../_lib/mappers.js';
import { getReviewsMap } from '../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const { scope } = req.query || {};
    const drivers = await prisma.driverProfile.findMany({
      where: {
        onboardingStatus: { not: 'draft' },
      },
      include: DRIVER_FULL_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });

    const allDocs = drivers.flatMap((d) => d.documents || []);
    const [signedUrlMap, reviewsMap] = await Promise.all([
      resolveDocUrlsMap(allDocs),
      getReviewsMap(),
    ]);
    const mapped = drivers.map((d) =>
      mapDriverToKycRecord(
        {
          ...d,
          rejectionReason: reviewsMap[d.id]?.rejectionReason || '',
          rejectionDetails: reviewsMap[d.id]?.rejectionDetails || {},
        },
        signedUrlMap
      )
    );

    if (scope === 'queue') {
      const queue = mapped.filter(
        (item) =>
          item.status === 'PENDING' ||
          item.personalStatus === 'PENDING' ||
          item.bankStatus === 'PENDING' ||
          item.vehicleStatus === 'PENDING'
      );
      return res.status(200).json({ ok: true, records: queue });
    }

    if (scope === 'history') {
      const history = mapped.filter(
        (item) =>
          item.status !== 'PENDING' &&
          item.personalStatus !== 'PENDING' &&
          item.bankStatus !== 'PENDING' &&
          item.vehicleStatus !== 'PENDING'
      );
      return res.status(200).json({ ok: true, records: history });
    }

    return res.status(200).json({ ok: true, records: mapped });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch KYC records', err.message);
  }
}
