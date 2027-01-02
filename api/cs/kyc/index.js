import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { buildReferralLookup, DRIVER_FULL_INCLUDE } from '../../_lib/driverLookup.js';
import { formatDateTime, mapDriverToKycRecord, resolveDocUrlsMap } from '../../_lib/mappers.js';
import { getAuditLogs, getReviewsMap } from '../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const { scope } = req.query || {};

    // Fast path for 04 KYC History: no need to sign document URLs
    if (scope === 'history') {
      const [logs, drivers, reviewsMap] = await Promise.all([
        getAuditLogs(300),
        prisma.driverProfile.findMany({
          where: {
            OR: [
              { onboardingStatus: { not: 'draft' } },
              { AND: [{ kyc: { isNot: null } }, { bank: { isNot: null } }] },
              { vehicles: { some: {} } },
            ],
          },
          select: {
            id: true,
            crewId: true,
            fullName: true,
            onboardingStatus: true,
            updatedAt: true,
            kyc: { select: { verified: true, kycStatus: true, updatedAt: true } },
            bank: { select: { locked: true, kycStatus: true, updatedAt: true } },
            vehicles: { select: { id: true, kycStatus: true, updatedAt: true }, take: 1 },
            documents: {
              where: { field: { in: ['vehicle_rc', 'vehicle_rc_front'] } },
              select: { field: true, verified: true },
            },
          },
          orderBy: { updatedAt: 'desc' },
        }),
        getReviewsMap(),
      ]);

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

      const seenKeys = new Set(
        formattedLogs.map((l) => `${l.driverId}:${l.section}:${l.action}`)
      );

      for (const d of drivers) {
        const rejDetails = reviewsMap[d.id]?.rejectionDetails || {};
        const isRejectedState = d.onboardingStatus === 'rejected';
        const personalStatus = !d.kyc
          ? null
          : d.kyc.verified || d.kyc.kycStatus === 'approved'
            ? 'APPROVED'
            : d.kyc.kycStatus === 'rejected'
              ? 'REJECTED'
              : isRejectedState && rejDetails.personal
                ? 'REJECTED'
                : 'PENDING';
        const bankStatus = !d.bank
          ? null
          : d.bank.kycStatus === 'approved' ||
              (d.bank.locked && d.bank.kycStatus !== 'pending')
            ? 'APPROVED'
            : d.bank.kycStatus === 'rejected'
              ? 'REJECTED'
              : isRejectedState && rejDetails.bank
                ? 'REJECTED'
                : 'PENDING';
        const rcVerified = Boolean(
          (d.documents || []).some((doc) => doc.verified) || d.onboardingStatus === 'approved'
        );
        const firstVehicle = d.vehicles?.[0];
        const vehicleStatus = !(d.vehicles && d.vehicles.length > 0)
          ? null
          : firstVehicle?.kycStatus === 'approved'
            ? 'APPROVED'
            : firstVehicle?.kycStatus === 'rejected'
              ? 'REJECTED'
              : rcVerified
                ? 'APPROVED'
                : isRejectedState && rejDetails.vehicle
                  ? 'REJECTED'
                  : 'PENDING';

        const sections = [
          {
            key: 'PERSONAL',
            status: personalStatus,
            reason: rejDetails.personal || '',
            ts: d.kyc?.updatedAt || d.updatedAt,
          },
          {
            key: 'BANK',
            status: bankStatus,
            reason: rejDetails.bank || '',
            ts: d.bank?.updatedAt || d.updatedAt,
          },
          {
            key: 'VEHICLE',
            status: vehicleStatus,
            reason: rejDetails.vehicle || '',
            ts: d.vehicles?.[0]?.updatedAt || d.updatedAt,
          },
        ];
        for (const s of sections) {
          if (s.status && s.status !== 'PENDING') {
            const dedupeKey = `${d.id}:${s.key}:${s.status}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              formattedLogs.push({
                id: `${d.id}-${s.key}`,
                driverId: d.id,
                crewId: d.crewId || d.id,
                fullName: (d.fullName || '').toUpperCase(),
                section: s.key,
                action: s.status,
                reason: s.status === 'REJECTED' ? s.reason : '',
                createdAtMs: s.ts ? new Date(s.ts).getTime() : 0,
                reviewedAt: s.ts ? formatDateTime(s.ts) : '—',
              });
            }
          }
        }
      }

      formattedLogs.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      return res.status(200).json({ ok: true, records: formattedLogs });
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
