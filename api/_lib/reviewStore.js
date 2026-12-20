import prisma from './prisma.js';

let tableEnsured = false;

async function ensureReviewTable() {
  if (tableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS cs_kyc_reviews (
      driver_id TEXT PRIMARY KEY,
      rejection_reason TEXT,
      rejection_details JSONB DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS cs_kyc_audit_logs (
      id TEXT PRIMARY KEY,
      driver_id TEXT NOT NULL,
      crew_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      section TEXT NOT NULL,
      action TEXT NOT NULL,
      reason TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  tableEnsured = true;
}

export async function appendAuditLog({ driverId, crewId, fullName, section, action, reason = '' }) {
  try {
    await ensureReviewTable();
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await prisma.$executeRawUnsafe(
      `
      INSERT INTO cs_kyc_audit_logs (id, driver_id, crew_id, full_name, section, action, reason, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      `,
      id,
      String(driverId),
      String(crewId),
      String(fullName || '').toUpperCase(),
      String(section || 'overall').toUpperCase(),
      String(action || '').toUpperCase(),
      reason || null
    );
  } catch {
    // Non-fatal
  }
}

export async function getAuditLogs(limit = 300) {
  try {
    await ensureReviewTable();
    const rows = await prisma.$queryRawUnsafe(
      `
      SELECT id, driver_id, crew_id, full_name, section, action, reason, created_at
      FROM cs_kyc_audit_logs
      ORDER BY created_at DESC
      LIMIT $1
      `,
      Number(limit) || 300
    );
    return rows || [];
  } catch {
    return [];
  }
}

export async function getReviewsMap() {
  try {
    await ensureReviewTable();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT driver_id, rejection_reason, rejection_details FROM cs_kyc_reviews`
    );
    const map = {};
    for (const row of rows || []) {
      map[row.driver_id] = {
        rejectionReason: row.rejection_reason || '',
        rejectionDetails:
          row.rejection_details && typeof row.rejection_details === 'object'
            ? row.rejection_details
            : {},
      };
    }
    return map;
  } catch {
    return {};
  }
}

export async function getReviewByDriverId(driverId) {
  try {
    await ensureReviewTable();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT driver_id, rejection_reason, rejection_details FROM cs_kyc_reviews WHERE driver_id = $1`,
      String(driverId)
    );
    const row = rows?.[0];
    if (!row) return { rejectionReason: '', rejectionDetails: {} };
    return {
      rejectionReason: row.rejection_reason || '',
      rejectionDetails:
        row.rejection_details && typeof row.rejection_details === 'object'
          ? row.rejection_details
          : {},
    };
  } catch {
    return { rejectionReason: '', rejectionDetails: {} };
  }
}

export async function saveReview(driverId, rejectionReason, rejectionDetails) {
  try {
    await ensureReviewTable();
    await prisma.$executeRawUnsafe(
      `
      INSERT INTO cs_kyc_reviews (driver_id, rejection_reason, rejection_details, updated_at)
      VALUES ($1, $2, $3::jsonb, NOW())
      ON CONFLICT (driver_id) DO UPDATE SET
        rejection_reason = EXCLUDED.rejection_reason,
        rejection_details = EXCLUDED.rejection_details,
        updated_at = NOW()
      `,
      String(driverId),
      rejectionReason || null,
      JSON.stringify(rejectionDetails || {})
    );
  } catch {
    // Non-fatal: never break KYC updates if review log fails
  }
}
