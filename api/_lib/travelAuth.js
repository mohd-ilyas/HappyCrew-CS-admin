import crypto from 'node:crypto';
import prisma from './prisma.js';
import { sendError } from './cors.js';
import { ensureTravelTables } from './travelStore.js';

const SESSION_DAYS = 30;

function sign(payload) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.DATABASE_URL;
  if (!secret) throw new Error('Server sign-in key is not configured.');
  return crypto.createHmac('sha256', secret).update(`travel-session:${payload}`).digest('base64url');
}

export function createTravelToken(partnerId) {
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ id: partnerId, expiresAt })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function readPartnerId(req) {
  const [payload, signature] = String(req.headers?.authorization || '')
    .replace(/^Bearer\s+/i, '')
    .split('.');
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return null;
  try {
    const { id, expiresAt } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return expiresAt > Date.now() ? id : null;
  } catch {
    return null;
  }
}

export async function requireTravelPartner(req, res) {
  await ensureTravelTables();
  const id = readPartnerId(req);
  if (!id) {
    sendError(res, 401, 'Please sign in again.');
    return null;
  }
  const partner = await prisma.travelPartner.findUnique({ where: { id } });
  if (!partner) {
    sendError(res, 401, 'Travel partner account not found.');
    return null;
  }
  if (partner.status === 'BLOCKED') {
    sendError(res, 403, 'Your travel partner account is blocked. Please contact support.');
    return null;
  }
  return partner;
}
