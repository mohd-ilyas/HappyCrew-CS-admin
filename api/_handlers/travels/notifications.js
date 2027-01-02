import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  try {
    const partner = await requireTravelPartner(req, res);
    if (!partner) return;

    if (req.method === 'GET') {
      const rows = await travelsPrisma.travelNotification.findMany({
        where: { travelPartnerId: partner.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      return res.status(200).json(
        rows.map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          isRead: Boolean(n.isRead),
          createdAt: n.createdAt,
        }))
      );
    }

    if (req.method === 'PATCH' || req.method === 'POST') {
      const { id } = req.body || {};
      if (id) {
        await travelsPrisma.travelNotification.updateMany({
          where: { id: String(id), travelPartnerId: partner.id },
          data: { isRead: true },
        });
      } else {
        await travelsPrisma.travelNotification.updateMany({
          where: { travelPartnerId: partner.id, isRead: false },
          data: { isRead: true },
        });
      }
      return res.status(200).json({ success: true });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    console.error('/api/travels/notifications error:', err);
    return sendError(res, 500, 'Failed to process travel notifications', err.message);
  }
}
