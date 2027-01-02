import crypto from 'node:crypto';
import { sendError } from './cors.js';
import { findActiveAdminById } from './adminStore.js';

const SESSION_DAYS = 7;

function sign(payload) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.DATABASE_URL;
  if (!secret) throw new Error('Server sign-in key is not configured.');
  return crypto.createHmac('sha256', secret).update(`admin-session:${payload}`).digest('base64url');
}

export function createAdminToken(adminId) {
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ id: adminId, expiresAt })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readAdminId(req) {
  const [payload, signature] = String(req.headers?.authorization || '')
    .replace(/^Bearer\s+/i, '')
    .split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return null;
  const { id, expiresAt } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  return expiresAt > Date.now() ? id : null;
}

// Returns the signed-in admin, or sends the error response and returns null.
// The account is re-read each time so blocking or removing an admin applies immediately.
export async function requireAdmin(req, res, role = null) {
  const id = readAdminId(req);
  const admin = id ? await findActiveAdminById(id) : null;
  if (!admin) {
    sendError(res, 401, 'Please sign in again.');
    return null;
  }
  if (role && admin.role !== role) {
    sendError(res, 403, 'Only the Master Admin can do this.');
    return null;
  }
  return admin;
}
