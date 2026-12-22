import prisma from '../_lib/prisma.js';
import { setCors, sendError } from '../_lib/cors.js';
import { requireAdmin } from '../_lib/auth.js';
import { DRIVER_FULL_INCLUDE } from '../_lib/driverLookup.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const { status, search, serviceOption, serviceTier, limit } = req.query || {};

    const where = {};
    if (status) {
      where.onboardingStatus = String(status);
    }
    if (serviceOption) {
      where.serviceOption = String(serviceOption);
    }
    if (serviceTier) {
      where.serviceTier = String(serviceTier);
    }
    if (search) {
      const q = String(search).trim();
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { mobile: { contains: q } },
        { email: { contains: q, mode: 'insensitive' } },
        { username: { contains: q, mode: 'insensitive' } },
        { crewId: { contains: q, mode: 'insensitive' } },
      ];
    }

    const take = limit ? Math.min(Number(limit) || 100, 500) : 200;

    const drivers = await prisma.driverProfile.findMany({
      where,
      include: DRIVER_FULL_INCLUDE,
      orderBy: { updatedAt: 'desc' },
      take,
    });

    return res.status(200).json({
      ok: true,
      count: drivers.length,
      fetchedAt: new Date().toISOString(),
      drivers,
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch drivers', err.message);
  }
}
