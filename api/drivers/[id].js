import prisma from '../_lib/prisma.js';
import { setCors, sendError } from '../_lib/cors.js';
import { DRIVER_FULL_INCLUDE, findDriverByIdOrCrewId } from '../_lib/driverLookup.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  const { id } = req.query || {};
  if (!id) return sendError(res, 400, 'Driver id or crewId is required');

  try {
    const existing = await findDriverByIdOrCrewId(String(id));
    if (!existing) return sendError(res, 404, 'Driver not found');

    if (req.method === 'GET') {
      return res.status(200).json({
        ok: true,
        canResubmit: existing.onboardingStatus === 'rejected',
        resubmitEnabled: existing.onboardingStatus === 'rejected',
        driver: existing,
      });
    }

    if (req.method === 'PATCH') {
      const { onboardingStatus, isOnline, crewId } = req.body || {};
      const data = {};
      if (onboardingStatus !== undefined) data.onboardingStatus = onboardingStatus;
      if (isOnline !== undefined) data.isOnline = Boolean(isOnline);
      if (crewId !== undefined) data.crewId = crewId;

      const updated = await prisma.driverProfile.update({
        where: { id: existing.id },
        data,
        include: DRIVER_FULL_INCLUDE,
      });

      return res.status(200).json({
        ok: true,
        driver: updated,
      });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    return sendError(res, 500, 'Driver endpoint error', err.message);
  }
}
