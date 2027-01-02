import prisma, { runOnce } from '../_lib/prisma.js';
import { setCors, sendError } from '../_lib/cors.js';
import { DRIVER_FULL_INCLUDE } from '../_lib/driverLookup.js';
import { formatDateTime, mapDriverToKycRecord, resolveDocUrlsMap } from '../_lib/mappers.js';
import { getReviewsMap } from '../_lib/reviewStore.js';

const CATEGORY_LABELS = {
  two_wheeler: '2 Wheeler',
  three_wheeler: '3 Wheeler',
  four_wheeler: '4 Wheeler',
  passenger_goods_auto: 'Passenger / Goods Auto',
};

const OWNERSHIP_LABELS = {
  own: 'OWN',
  friends_family: 'FRIENDS / FAMILY',
  rent: 'RENT',
};

const ensureDeletedTables = runOnce(async () => {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.deleted_vehicles (
      id TEXT PRIMARY KEY,
      driver_id TEXT NOT NULL,
      crew_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      vehicle_id TEXT NOT NULL,
      vehicle_number INTEGER,
      category TEXT NOT NULL,
      ownership_type TEXT,
      rc_number TEXT,
      brand_name TEXT,
      model_name TEXT,
      vehicle_status TEXT NOT NULL,
      rejection_reason TEXT,
      vehicle_snapshot JSONB DEFAULT '{}'::jsonb,
      deleted_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS public.deleted_accounts (
      id TEXT PRIMARY KEY,
      driver_id TEXT NOT NULL UNIQUE,
      crew_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      email TEXT,
      username TEXT NOT NULL,
      onboarding_status TEXT NOT NULL,
      personal_status TEXT,
      bank_status TEXT,
      vehicles_count INTEGER DEFAULT 0,
      pending_wallet_cleared NUMERIC DEFAULT 0,
      account_snapshot JSONB DEFAULT '{}'::jsonb,
      deleted_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
});

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    await ensureDeletedTables();
    const [vehicleRows, accountRows] = await Promise.all([
      prisma.$queryRawUnsafe(`
        SELECT
          id,
          driver_id,
          crew_id,
          full_name,
          vehicle_id,
          vehicle_number,
          category,
          ownership_type,
          rc_number,
          brand_name,
          model_name,
          vehicle_status,
          rejection_reason,
          vehicle_snapshot,
          deleted_at
        FROM public.deleted_vehicles
        ORDER BY deleted_at DESC
        LIMIT 500
      `),
      prisma.$queryRawUnsafe(`
        SELECT
          id,
          driver_id,
          crew_id,
          full_name,
          mobile,
          email,
          username,
          onboarding_status,
          personal_status,
          bank_status,
          vehicles_count,
          pending_wallet_cleared,
          account_snapshot,
          deleted_at
        FROM public.deleted_accounts
        ORDER BY deleted_at DESC
        LIMIT 500
      `),
    ]);

    const deletedDriverIds = Array.from(
      new Set((accountRows || []).map((row) => String(row.driver_id)).filter(Boolean))
    );

    const [drivers, reviewsMap] =
      deletedDriverIds.length > 0
        ? await Promise.all([
            prisma.driverProfile.findMany({
              where: { id: { in: deletedDriverIds } },
              include: DRIVER_FULL_INCLUDE,
            }),
            getReviewsMap(),
          ])
        : [[], {}];

    const allDocs = drivers.flatMap((d) => d.documents || []);
    const signedUrlMap = allDocs.length > 0 ? await resolveDocUrlsMap(allDocs) : {};
    const driverById = new Map();
    for (const d of drivers) {
      driverById.set(
        d.id,
        mapDriverToKycRecord(
          {
            ...d,
            rejectionReason: reviewsMap[d.id]?.rejectionReason || '',
            rejectionDetails: reviewsMap[d.id]?.rejectionDetails || {},
          },
          signedUrlMap
        )
      );
    }

    const records = (vehicleRows || []).map((row) => ({
      id: row.id,
      driverId: row.driver_id,
      crewId: row.crew_id,
      fullName: (row.full_name || '').toUpperCase(),
      vehicleId: row.vehicle_id,
      vehicleNumber: row.vehicle_number ?? null,
      serial: row.vehicle_number ? String(row.vehicle_number).padStart(2, '0') : '—',
      category: CATEGORY_LABELS[row.category] || row.category || '—',
      ownershipType: OWNERSHIP_LABELS[row.ownership_type] || row.ownership_type || '—',
      rcNumber: row.rc_number || '—',
      brandName: row.brand_name || '',
      modelName: row.model_name || '—',
      vehicleStatus: (row.vehicle_status || 'REJECTED').toUpperCase(),
      rejectionReason: row.rejection_reason || '',
      vehicleSnapshot:
        row.vehicle_snapshot && typeof row.vehicle_snapshot === 'object'
          ? row.vehicle_snapshot
          : {},
      deletedAtMs: row.deleted_at ? new Date(row.deleted_at).getTime() : 0,
      deletedAt: formatDateTime(row.deleted_at),
    }));

    const deletedAccounts = (accountRows || []).map((row) => {
      const fullRecord = driverById.get(row.driver_id) || null;
      const rawRowEmail =
        row.email && !String(row.email).toLowerCase().endsWith('@drivers.happycrew.in')
          ? row.email
          : '';
      return {
        id: row.id,
        driverId: row.driver_id,
        crewId: row.crew_id || fullRecord?.crewId || row.driver_id,
        fullName: ((fullRecord?.fullName || row.full_name) ?? '').toUpperCase(),
        mobile: fullRecord?.mobile || row.mobile || '—',
        email: fullRecord?.email || rawRowEmail || 'NULL',
        username: fullRecord?.username || row.username || '—',
        onboardingStatus: fullRecord?.onboardingStatus || row.onboarding_status || '—',
        personalStatus: fullRecord?.personalStatus || row.personal_status || null,
        bankStatus: fullRecord?.bankStatus || row.bank_status || null,
        vehiclesCount:
          fullRecord?.vehiclesList?.length ??
          (typeof row.vehicles_count === 'number' ? row.vehicles_count : 0),
        pendingWalletCleared: Number(row.pending_wallet_cleared ?? 0),
        accountStatus: 'ACCOUNT DELETED',
        dataRetained: true,
        accountSnapshot:
          row.account_snapshot && typeof row.account_snapshot === 'object'
            ? row.account_snapshot
            : {},
        fullRecord,
        deletedAtMs: row.deleted_at ? new Date(row.deleted_at).getTime() : 0,
        deletedAt: formatDateTime(row.deleted_at),
      };
    });

    return res.status(200).json({ ok: true, records, deletedAccounts });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch deleted records', err.message);
  }
}
