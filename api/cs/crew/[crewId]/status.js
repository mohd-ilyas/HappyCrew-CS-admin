import prisma from '../../../_lib/prisma.js';
import { setCors, sendError } from '../../../_lib/cors.js';
import { DRIVER_FULL_INCLUDE, findDriverByIdOrCrewId } from '../../../_lib/driverLookup.js';
import { mapDriverToCrewRow } from '../../../_lib/mappers.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PATCH') {
    return sendError(res, 405, 'Method not allowed');
  }

  const { crewId } = req.query || {};
  if (!crewId) return sendError(res, 400, 'crewId is required');

  try {
    const driver = await findDriverByIdOrCrewId(String(crewId));
    if (!driver) return sendError(res, 404, 'Crew member not found');

    const nextOnboarding =
      driver.onboardingStatus === 'rejected' ? 'approved' : 'rejected';

    const updated = await prisma.driverProfile.update({
      where: { id: driver.id },
      data: {
        onboardingStatus: nextOnboarding,
        ...(nextOnboarding === 'rejected' ? { isOnline: false } : {}),
      },
      include: DRIVER_FULL_INCLUDE,
    });

    return res.status(200).json({
      ok: true,
      crew: mapDriverToCrewRow(updated),
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to toggle crew status', err.message);
  }
}
