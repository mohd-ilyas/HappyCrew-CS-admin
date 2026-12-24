import prisma from '../_lib/prisma.js';
import { setCors, sendError } from '../_lib/cors.js';
import { formatDateTime } from '../_lib/mappers.js';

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

async function ensureDeletedVehiclesTable() {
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
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    await ensureDeletedVehiclesTable();
    const rows = await prisma.$queryRawUnsafe(`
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
    `);

    const records = (rows || []).map((row) => ({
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

    return res.status(200).json({ ok: true, records });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch deleted vehicles', err.message);
  }
}
