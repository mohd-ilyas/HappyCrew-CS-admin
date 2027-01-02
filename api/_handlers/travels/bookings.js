import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';

function formatBooking(b) {
  return {
    id: b.id,
    bookingCode: b.bookingCode,
    customerName: b.customerName,
    customerMobile: b.customerMobile,
    serviceKey: b.serviceKey,
    vehicleKey: b.vehicleKey,
    packageName: b.package?.name || null,
    pickupLocation: b.pickupLocation,
    dropLocation: b.dropLocation || null,
    pickupAt: b.pickupAt,
    totalAmount: String(b.totalAmount),
    status: b.status,
    createdAt: b.createdAt,
  };
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const partner = await requireTravelPartner(req, res);
    if (!partner) return;

    const rows = await travelsPrisma.travelBooking.findMany({
      where: { travelPartnerId: partner.id },
      include: { package: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const formatted = rows.map(formatBooking);
    const activeTrips = formatted.filter((b) =>
      ['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(b.status)
    );
    const history = formatted.filter((b) =>
      ['COMPLETED', 'CANCELLED'].includes(b.status)
    );

    return res.status(200).json({ activeTrips, history });
  } catch (err) {
    console.error('GET /api/travels/bookings error:', err);
    return sendError(res, 500, 'Failed to fetch travel bookings', err.message);
  }
}
