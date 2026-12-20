import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { DRIVER_FULL_INCLUDE } from '../../_lib/driverLookup.js';
import { mapDriverToCrewRow } from '../../_lib/mappers.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const drivers = await prisma.driverProfile.findMany({
      where: {
        onboardingStatus: { not: 'draft' },
        OR: [{ kyc: { is: { verified: true } } }, { onboardingStatus: 'approved' }],
      },
      include: DRIVER_FULL_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return res.status(200).json({
      ok: true,
      crew: drivers.map(mapDriverToCrewRow),
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to fetch crew list', err.message);
  }
}
