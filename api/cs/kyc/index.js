import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { DRIVER_FULL_INCLUDE } from '../../_lib/driverLookup.js';
import { formatDateTime, mapDriverToKycRecord, resolveDocUrlsMap } from '../../_lib/mappers.js';
import { getAuditLogs, getReviewsMap } from '../../_lib/reviewStore.js';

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
      const logs = await getAuditLogs(300);
      const formattedLogs = logs.map((l) => ({
        id: l.id,
        driverId: l.driver_id,
        crewId: l.crew_id,
        fullName: l.full_name,
        section: l.section,
        action: l.action,
        reason: l.reason || '',
        createdAtMs: l.created_at ? new Date(l.created_at).getTime() : 0,
        reviewedAt: formatDateTime(l.created_at),
      }));

      // Track which (driverId, section, action) already have audit log entries
      const seenKeys = new Set(
        formattedLogs.map((l) => `${l.driverId}:${l.section}:${l.action}`)
      );

      // Include any earlier approved/rejected sections from before cs_kyc_audit_logs existed
      for (const item of mapped) {
        const sections = [
          { key: 'PERSONAL', status: item.personalStatus, reason: item.rejectionReasons?.personal || '' },
          { key: 'BANK', status: item.bankStatus, reason: item.rejectionReasons?.bank || '' },
          { key: 'VEHICLE', status: item.vehicleStatus, reason: item.rejectionReasons?.vehicle || '' },
        ];
        for (const s of sections) {
          if (s.status && s.status !== 'PENDING') {
            const dedupeKey = `${item.driverId}:${s.key}:${s.status}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              formattedLogs.push({
                id: `${item.id}-${s.key}`,
                driverId: item.driverId,
                crewId: item.crewId,
                fullName: item.fullName,
                section: s.key,
                action: s.status,
                reason: s.status === 'REJECTED' ? s.reason : '',
                createdAtMs: item.updatedAtMs || 0,
                reviewedAt: item.reviewedAt || '—',
              });
            }
          }
        }
      }

      formattedLogs.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      return res.status(200).json({ ok: true, records: formattedLogs });
    }

    return res.status(200).json({ ok: true, records: mapped });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch KYC records', err.message);
  }
}
