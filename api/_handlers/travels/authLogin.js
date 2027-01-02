import crypto from 'node:crypto';
import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { createTravelToken } from '../../_lib/travelAuth.js';
import { formatTravelProfile } from '../../_lib/travelStore.js';

function verifyPassword(plain, stored) {
  if (!stored) return false;
  const candidate = String(plain || '').trim();
  const saved = String(stored).trim();
  if (!candidate || !saved) return false;

  if (saved.startsWith('scrypt:')) {
    const [, salt, hash] = saved.split(':');
    if (!salt || !hash) return false;
    const derived = crypto.scryptSync(candidate, salt, 64).toString('hex');
    const a = Buffer.from(derived, 'hex');
    const b = Buffer.from(hash, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const a = Buffer.from(candidate);
  const b = Buffer.from(saved);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'POST') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const { username, password } = req.body || {};
    const loginId = String(username || '').trim();

    if (!loginId || !String(password || '').trim()) {
      return sendError(res, 400, 'Username and password are required.');
    }

    const partner = await travelsPrisma.travelPartner.findFirst({
      where: {
        OR: [
          { username: { equals: loginId, mode: 'insensitive' } },
          { travelId: { equals: loginId, mode: 'insensitive' } },
          { mobileNumber: loginId },
        ],
      },
    });

    if (!partner || !verifyPassword(password, partner.passwordHash)) {
      return sendError(res, 401, 'Invalid username or password.');
    }

    if (partner.status !== 'ACTIVE') {
      return sendError(res, 403, 'Your travel partner account is blocked. Please contact support.');
    }

    const updated = await travelsPrisma.travelPartner.update({
      where: { id: partner.id },
      data: { lastLoginAt: new Date() },
    });

    const token = createTravelToken(updated.id);
    return res.status(200).json({
      token,
      partner: formatTravelProfile(updated),
    });
  } catch (err) {
    console.error('POST /api/travels/auth/login error:', err);
    return sendError(res, 500, 'Failed to sign in', err.message);
  }
}
