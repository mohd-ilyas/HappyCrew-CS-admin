import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { buildReferralLookup, DRIVER_FULL_INCLUDE } from '../../_lib/driverLookup.js';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { mapDriverToKycRecord, resolveDocUrlsMap } from '../../_lib/mappers.js';
import { formatAuditLog, getAuditLogs, getReviewsMap } from '../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const { scope } = req.query || {};

    // 04 KYC History: each CS Admin sees only their own work
    if (scope === 'history') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      const logs = await getAuditLogs({
        adminId: admin.role === 'MASTER_ADMIN' ? '' : admin.id,
      });
      return res.status(200).json({ ok: true, records: logs.map(formatAuditLog) });
    }

    const [drivers, reviewsMap] = await Promise.all([
      prisma.driverProfile.findMany({
        where: {
          OR: [
            { onboardingStatus: { not: 'draft' } },
            { AND: [{ kyc: { isNot: null } }, { bank: { isNot: null } }] },
            { vehicles: { some: {} } },
          ],
        },
        include: DRIVER_FULL_INCLUDE,
        orderBy: { updatedAt: 'desc' },
      }),
      getReviewsMap(),
    ]);

    const allDocs = drivers.flatMap((d) => d.documents || []);
    const [signedUrlMap, getReferralInfo] = await Promise.all([
      resolveDocUrlsMap(allDocs),
      buildReferralLookup(drivers, reviewsMap),
    ]);
    const mapped = drivers.map((d) => ({
      ...mapDriverToKycRecord(
        {
          ...d,
          rejectionReason: reviewsMap[d.id]?.rejectionReason || '',
          rejectionDetails: reviewsMap[d.id]?.rejectionDetails || {},
        },
        signedUrlMap
      ),
      ...getReferralInfo(d),
    }));

    const activeMapped = mapped.filter((item) => !item.isDeleted);

    if (scope === 'queue') {
      const queue = activeMapped.filter(
        (item) =>
          item.personalStatus === 'PENDING' ||
          item.bankStatus === 'PENDING' ||
          item.vehicleStatus === 'PENDING'
      );
      return res.status(200).json({ ok: true, records: queue });
    }

    return res.status(200).json({ ok: true, records: activeMapped });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch KYC records', err.message);
  }
}
