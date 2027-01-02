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

    const services = Array.isArray(req.body?.services)
      ? req.body.services.map((s) => String(s).trim()).filter(Boolean)
      : [];

    await prisma.travelPartner.update({
      where: { id: partner.id },
      data: { services },
    });

    return res.status(200).json({ ok: true, success: true, services });
  } catch (err) {
    console.error('PUT /api/travels/services error:', err);
    return sendError(res, 500, 'Failed to save travel services', err.message);
  }
}
