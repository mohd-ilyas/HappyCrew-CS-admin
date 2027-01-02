import crypto from 'node:crypto';
import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { formatCsTravel } from '../../_lib/travelStore.js';

function hashPassword(password) {
  const clean = String(password || '').trim();
  if (!clean) {
    const fallback = crypto.randomBytes(6).toString('hex');
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(fallback, salt, 64).toString('hex');
    return `scrypt:${salt}:${hash}`;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(clean, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const rows = await travelsPrisma.travelPartner.findMany({
        include: {
          kyc: true,
          services: true,
          vehiclePricing: { orderBy: { createdAt: 'asc' } },
          packages: { orderBy: { createdAt: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json({ ok: true, travels: rows.map(formatCsTravel) });
    }

    if (req.method === 'POST') {
      const {
        travelName,
        cityTown,
        location,
        mobileNumber,
        email,
        managerName,
        managerMobile,
        username,
        password,
      } = req.body || {};

      if (!String(travelName || '').trim() || !String(mobileNumber || '').trim()) {
        return sendError(res, 400, 'Travel Name and Mobile Number are required.');
      }

      const count = await travelsPrisma.travelPartner.count();
      const nextNum = 1001 + count;
      const travelId = `TRV-${nextNum}`;
      const cleanUsername = String(username || `trv_${nextNum}`).trim();

      const created = await travelsPrisma.travelPartner.create({
        data: {
          travelId,
          travelName: String(travelName).trim().toUpperCase(),
          cityTown: cityTown ? String(cityTown).trim().toUpperCase() : null,
          location: location ? String(location).trim() : cityTown ? String(cityTown).trim() : null,
          mobileNumber: String(mobileNumber).trim(),
          email: email ? String(email).trim() : null,
          managerName: managerName ? String(managerName).trim().toUpperCase() : null,
          managerMobile: managerMobile ? String(managerMobile).trim() : null,
          username: cleanUsername,
          passwordHash: hashPassword(password),
          status: 'ACTIVE',
        },
        include: {
          kyc: true,
          services: true,
          packages: true,
        },
      });

      return res.status(201).json({ ok: true, travel: formatCsTravel(created) });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    return sendError(res, 500, 'Travels endpoint error', err.message);
  }
}
