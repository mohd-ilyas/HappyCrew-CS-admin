import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PUT' && req.method !== 'POST') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const partner = await requireTravelPartner(req, res);
    if (!partner) return;

    const vehicles = Array.isArray(req.body?.vehicles) ? req.body.vehicles : [];

    await prisma.travelPartner.update({
      where: { id: partner.id },
      data: { vehiclePricing: vehicles },
    });

    return res.status(200).json({ ok: true, success: true });
  } catch (err) {
    console.error('PUT /api/travels/vehicle-pricing error:', err);
    return sendError(res, 500, 'Failed to save vehicle pricing', err.message);
  }
}
