import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';

function formatPackage(pkg) {
  return {
    id: pkg.id,
    title: pkg.name,
    description: pkg.description || '',
    price: String(pkg.price),
    status: pkg.status || 'PENDING',
    rejectionReason: pkg.rejectionReason || null,
  };
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  try {
    const partner = await requireTravelPartner(req, res);
    if (!partner) return;

    if (req.method === 'GET') {
      const rows = await travelsPrisma.travelPackage.findMany({
        where: { travelPartnerId: partner.id },
        orderBy: { createdAt: 'asc' },
      });
      return res.status(200).json(rows.map(formatPackage));
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const incoming = Array.isArray(req.body?.packages) ? req.body.packages : [];

      const savedRows = await travelsPrisma.$transaction(async (tx) => {
        await tx.travelPackage.deleteMany({ where: { travelPartnerId: partner.id } });
        const created = [];
        for (let i = 0; i < incoming.length; i += 1) {
          const item = incoming[i] || {};
          const name = String(item.title || item.name || '').trim();
          const numericPrice = Number(String(item.price ?? '').trim());
          if (!name || !Number.isFinite(numericPrice)) continue;

          const row = await tx.travelPackage.create({
            data: {
              travelPartnerId: partner.id,
              serial: String(i + 1).padStart(2, '0'),
              name,
              description: item.description ? String(item.description).trim() : '',
              price: numericPrice,
              status: 'PENDING',
            },
          });
          created.push(row);
        }
        return created;
      });

      return res.status(200).json({
        success: true,
        packages: savedRows.map(formatPackage),
      });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    console.error('/api/travels/packages error:', err);
    return sendError(res, 500, 'Failed to process travel packages', err.message);
  }
}
