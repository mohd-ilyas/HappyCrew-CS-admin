import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';

const VALID_VEHICLES = new Set(['hatchback', 'sedan', 'suv', 'mpv', 'caravan', 'others']);

function toVehicleKey(id) {
  const normalized = String(id || '').trim().toLowerCase();
  return VALID_VEHICLES.has(normalized) ? normalized : 'others';
}

function toOptionalDecimal(val) {
  const s = String(val ?? '').trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function toOptionalInt(val) {
  const s = String(val ?? '').trim();
  if (!s) return null;
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PUT' && req.method !== 'POST') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const partner = await requireTravelPartner(req, res);
    if (!partner) return;

    const vehicles = Array.isArray(req.body?.vehicles) ? req.body.vehicles : [];

    await travelsPrisma.$transaction(async (tx) => {
      for (const v of vehicles) {
        if (!v) continue;
        const vehicleKey = toVehicleKey(v.id);
        const customName =
          v.isCustom || vehicleKey === 'others'
            ? String(v.customName || v.name || '').trim() || null
            : null;
        const vehicleEnabled = Boolean(v.enabled);

        const entries = [
          { tripCategory: 'local', serviceKey: 'personal', block: v.local?.personal },
          { tripCategory: 'local', serviceKey: 'weddings', block: v.local?.wedding },
          { tripCategory: 'local', serviceKey: 'office_purpose', block: v.local?.office },
          { tripCategory: 'out_station', serviceKey: 'one_way_trips', block: v.outStation?.oneWay },
          { tripCategory: 'out_station', serviceKey: 'round_trips', block: v.outStation?.roundTrip },
        ];

        for (const { tripCategory, serviceKey, block } of entries) {
          if (!block) continue;
          const payload = {
            vehicleEnabled,
            pricingEnabled: Boolean(block.enabled),
            driverPrice: toOptionalDecimal(block.driverPrice),
            vehicleRent: toOptionalDecimal(block.vehicleRent),
            kmLimit: toOptionalInt(block.kmLimit),
            pricePerKm: toOptionalDecimal(block.pricePerKm),
          };

          const existing = await tx.travelVehiclePricing.findFirst({
            where: {
              travelPartnerId: partner.id,
              vehicleKey,
              customName,
              tripCategory,
              serviceKey,
            },
          });

          if (existing) {
            await tx.travelVehiclePricing.update({
              where: { id: existing.id },
              data: payload,
            });
          } else {
            await tx.travelVehiclePricing.create({
              data: {
                travelPartnerId: partner.id,
                vehicleKey,
                customName,
                tripCategory,
                serviceKey,
                ...payload,
              },
            });
          }
        }
      }
    });

    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('PUT /api/travels/vehicle-pricing error:', err);
    return sendError(res, 500, 'Failed to save vehicle pricing', err.message);
  }
}
