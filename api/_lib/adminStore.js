import prisma from './prisma.js';

let adminTableEnsured = false;

const MASTER_USERNAME = (process.env.MASTER_ADMIN_USER || 'EVORES_MASTER_01').trim();
const MASTER_PASSWORD = process.env.MASTER_ADMIN_PASS || 'Ev0r3s#Master@2027!';

const DEFAULT_CS_ADMINS = [
  { id: 'adm-001', name: 'CS ADMIN', username: 'CS ADMIN', password: 'happyride-cs', status: 'ACTIVE' },
  { id: 'adm-002', name: 'ARAVIND', username: 'ARAVIND', password: 'aravind@123', status: 'ACTIVE' },
  { id: 'adm-003', name: 'PRIYA', username: 'PRIYA', password: 'priya@123', status: 'ACTIVE' },
];

async function ensureAdminTable() {
  if (adminTableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS cs_admin_accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'CS_ADMIN',
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  const existing = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS cnt FROM cs_admin_accounts`);
  if ((existing?.[0]?.cnt || 0) === 0) {
    for (const adm of DEFAULT_CS_ADMINS) {
      await prisma.$executeRawUnsafe(
        `
        INSERT INTO cs_admin_accounts (id, name, username, password, role, status)
        VALUES ($1, $2, $3, $4, 'CS_ADMIN', $5)
        ON CONFLICT (username) DO NOTHING
        `,
        adm.id,
        adm.name,
        adm.username.toUpperCase(),
        adm.password,
        adm.status
      );
    }
  }
  adminTableEnsured = true;
}

export async function authenticateAdmin(usernameInput, passwordInput, requestedRole) {
  const uname = String(usernameInput || '').trim().toUpperCase();
  const pwd = String(passwordInput || '');

  // Check Master Admin (single-person default access)
  if (
    uname === MASTER_USERNAME.toUpperCase() &&
    pwd === MASTER_PASSWORD &&
    (!requestedRole || requestedRole === 'MASTER_ADMIN')
  ) {
    return {
      ok: true,
      user: {
        id: 'master-admin',
        name: MASTER_USERNAME.toUpperCase(),
        username: MASTER_USERNAME.toUpperCase(),
        role: 'MASTER_ADMIN',
      },
    };
  }

  if (requestedRole === 'MASTER_ADMIN') {
    return { ok: false, error: 'Invalid Master Admin credentials.' };
  }

  try {
    await ensureAdminTable();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT id, name, username, password, role, status FROM cs_admin_accounts WHERE UPPER(username) = $1 LIMIT 1`,
      uname
    );
    const admin = rows?.[0];
    if (admin) {
      if (admin.status === 'BLOCKED') {
        return { ok: false, error: 'This CS Admin account is blocked by Master Admin.' };
      }
      if (admin.password !== pwd) {
        return { ok: false, error: 'Invalid CS Admin credentials.' };
      }
      return {
        ok: true,
        user: {
          id: admin.id,
          name: admin.name,
          username: admin.username,
          role: 'CS_ADMIN',
        },
      };
    }
  } catch {
    // Fallback to default CS admins if DB table unavailable
    const fallback = DEFAULT_CS_ADMINS.find(
      (a) => a.username.toUpperCase() === uname && a.password === pwd
    );
    if (fallback) {
      return {
        ok: true,
        user: {
          id: fallback.id,
          name: fallback.name,
          username: fallback.username,
          role: 'CS_ADMIN',
        },
      };
    }
  }

  return { ok: false, error: 'Invalid username or password.' };
}

export async function listCsAdmins() {
  try {
    await ensureAdminTable();
    const rows = await prisma.$queryRawUnsafe(
      `SELECT id, name, username, role, status, created_at FROM cs_admin_accounts ORDER BY created_at ASC`
    );
    return (rows || []).map((r) => ({
      id: r.id,
      name: r.name,
      username: r.username,
      role: r.role,
      status: r.status,
      createdAt: r.created_at,
    }));
  } catch {
    return DEFAULT_CS_ADMINS.map(({ password: _p, ...rest }) => rest);
  }
}

export async function createCsAdmin({ name, username, password }) {
  await ensureAdminTable();
  const cleanName = String(name || '').trim().toUpperCase();
  const cleanUser = String(username || '').trim().toUpperCase();
  const cleanPass = String(password || '').trim();
  if (!cleanName || !cleanUser || !cleanPass) {
    throw new Error('Name, username, and password are required.');
  }
  const id = `adm-${Date.now().toString(36)}`;
  await prisma.$executeRawUnsafe(
    `
    INSERT INTO cs_admin_accounts (id, name, username, password, role, status)
    VALUES ($1, $2, $3, $4, 'CS_ADMIN', 'ACTIVE')
    `,
    id,
    cleanName,
    cleanUser,
    cleanPass
  );
  return { id, name: cleanName, username: cleanUser, role: 'CS_ADMIN', status: 'ACTIVE' };
}

export async function toggleCsAdminStatus(id) {
  await ensureAdminTable();
  const rows = await prisma.$queryRawUnsafe(
    `SELECT id, name, username, role, status FROM cs_admin_accounts WHERE id = $1 LIMIT 1`,
    String(id)
  );
  const existing = rows?.[0];
  if (!existing) throw new Error('Admin not found.');
  const nextStatus = existing.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
  await prisma.$executeRawUnsafe(
    `UPDATE cs_admin_accounts SET status = $1 WHERE id = $2`,
    nextStatus,
    String(id)
  );
  return { ...existing, status: nextStatus };
}

export async function deleteCsAdmin(id) {
  await ensureAdminTable();
  await prisma.$executeRawUnsafe(
    `DELETE FROM cs_admin_accounts WHERE id = $1`,
    String(id)
  );
  return { deleted: true, id };
}
