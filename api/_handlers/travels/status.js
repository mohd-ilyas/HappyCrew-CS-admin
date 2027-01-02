import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PATCH' && req.method !== 'POST') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const { travelId } = req.query;
    const { status } = req.body || {};

    if (!travelId || typeof travelId !== 'string') {
      return sendError(res, 400, 'travelId is required');
    }

    const rawStatus = String(status || '').trim().toUpperCase();
    if (rawStatus && !['ACTIVE', 'BLOCKED'].includes(rawStatus)) {
      return sendError(res, 400, 'status must be ACTIVE or BLOCKED');
    }

    const existing = await prisma.travelPartner.findFirst({
      where: {
        OR: [{ id: travelId }, { travelId }],
      },
    });

    if (!existing) {
      return sendError(res, 404, 'Travel partner not found');
    }

    const nextStatus = rawStatus || (existing.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE');

    const updated = await prisma.travelPartner.update({
      where: { id: existing.id },
      data: { status: nextStatus },
    });

    return res.status(200).json({ ok: true, travel: updated });
  } catch (error) {
    console.error('PATCH /api/cs/travels/:travelId/status error:', error);
    return sendError(res, 500, 'Failed to update travel partner status', error.message);
  }
}
