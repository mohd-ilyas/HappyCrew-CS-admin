import prisma from '../../../_lib/prisma.js';
import { setCors, sendError } from '../../../_lib/cors.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PATCH') {
    return sendError(res, 405, 'Method not allowed');
  }

  const { travelId } = req.query || {};
  if (!travelId) return sendError(res, 400, 'travelId is required');

  try {
    const existing = await prisma.travelPartner.findUnique({
      where: { travelId: String(travelId) },
    });
    if (!existing) return sendError(res, 404, 'Travel agency not found');

    const nextStatus = existing.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE';
    const updated = await prisma.travelPartner.update({
      where: { id: existing.id },
      data: { status: nextStatus },
      include: { packages: { orderBy: { createdAt: 'asc' } } },
    });

    return res.status(200).json({
      ok: true,
      travel: {
        id: updated.id,
        travelId: updated.travelId,
        joinedOn: new Date(updated.createdAt).toLocaleDateString('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        travelName: (updated.travelName || '').toUpperCase(),
        cityTown: (updated.cityTown || '—').toUpperCase(),
        email: updated.email || '—',
        mobileNumber: updated.mobileNumber || '',
        managerName: (updated.managerName || '—').toUpperCase(),
        managerMobile: updated.managerMobile || '—',
        username: updated.username || '',
        businessType: updated.businessType || 'PVT',
        incorporationCert: updated.incorporationCert || 'PENDING UPLOAD',
        businessPan: updated.businessPan || 'PENDING UPLOAD',
        gstinNumber: updated.gstinNumber || 'PENDING UPLOAD',
        gstCert: updated.gstCert || 'PENDING UPLOAD',
        services:
          Array.isArray(updated.services) && updated.services.length > 0
            ? updated.services
            : ['INTERCITY 4W'],
        packages: updated.packages || [],
        status: updated.status,
      },
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to toggle travel status', err.message);
  }
}
