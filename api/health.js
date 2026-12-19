import prisma from './_lib/prisma.js';
import { setCors, sendError } from './_lib/cors.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;
  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const count = await prisma.driverProfile.count();
    return res.status(200).json({
      ok: true,
      service: 'happy-crew-cs-admin-api',
      database: 'connected',
      driverCount: count,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return sendError(res, 500, 'Database connection failed', err.message);
  }
}
