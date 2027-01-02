import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';

const VALID_SERVICES = new Set([
  'personal',
  'weddings',
  'office_purpose',
  'round_trips',
  'one_way_trips',
]);

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PUT' && req.method !== 'POST') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const partner = await requireTravelPartner(req, res);
    if (!partner) return;

    const incoming = Array.isArray(req.body?.services) ? req.body.services : [];
    const selected = [...new Set(incoming.map((s) => String(s).trim()).filter((s) => VALID_SERVICES.has(s)))];

    await travelsPrisma.$transaction(async (tx) => {
      await tx.travelService.deleteMany({
        where: {
          travelPartnerId: partner.id,
          ...(selected.length > 0 ? { serviceKey: { notIn: selected } } : {}),
        },
      });

      for (const serviceKey of selected) {
        await tx.travelService.upsert({
          where: {
            travelPartnerId_serviceKey: {
              travelPartnerId: partner.id,
              serviceKey,
            },
          },
          create: {
            travelPartnerId: partner.id,
            serviceKey,
            enabled: true,
          },
          update: {
            enabled: true,
          },
        });
      }
    });

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('PUT /api/travels/services error:', err);
    return sendError(res, 500, 'Failed to save travel services', err.message);
  }
}
