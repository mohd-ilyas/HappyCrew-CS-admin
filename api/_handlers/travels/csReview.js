import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PATCH' && req.method !== 'POST') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const { travelId, packageId } = req.query;
    const { status, rejectionReason } = req.body || {};

    if (!travelId || typeof travelId !== 'string') {
      return sendError(res, 400, 'travelId is required');
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(travelId);
    const partner = await travelsPrisma.travelPartner.findFirst({
      where: isUuid ? { OR: [{ id: travelId }, { travelId }] } : { travelId },
    });

    if (!partner) {
      return sendError(res, 404, 'Travel partner not found');
    }

    if (packageId) {
      const raw = String(status || '').trim().toUpperCase();
      const normalized = raw === 'ACCEPTED' ? 'APPROVED' : raw;
      if (!['APPROVED', 'REJECTED', 'PENDING'].includes(normalized)) {
        return sendError(res, 400, 'status must be APPROVED, REJECTED, or PENDING');
      }

      const pkg = await travelsPrisma.travelPackage.findFirst({
        where: { id: String(packageId), travelPartnerId: partner.id },
      });

      if (!pkg) {
        return sendError(res, 404, 'Travel package not found');
      }

      const reason = normalized === 'REJECTED' ? String(rejectionReason || '').trim() || null : null;
      const updatedPkg = await travelsPrisma.travelPackage.update({
        where: { id: pkg.id },
        data: {
          status: normalized,
          rejectionReason: reason,
        },
      });

      if (normalized === 'APPROVED' || normalized === 'REJECTED') {
        await travelsPrisma.travelNotification.create({
          data: {
            travelPartnerId: partner.id,
            title: normalized === 'APPROVED' ? 'Package Approved' : 'Package Rejected',
            message:
              normalized === 'APPROVED'
                ? `Your package "${pkg.name}" (₹${pkg.price}) has been approved by CS Admin.`
                : `Your package "${pkg.name}" was rejected.${reason ? ` Reason: ${reason}` : ''}`,
          },
        });
      }

      return res.status(200).json({ ok: true, package: updatedPkg });
    }

    const kycStatus = String(status || '').trim().toLowerCase();
    if (!['approved', 'rejected', 'pending'].includes(kycStatus)) {
      return sendError(res, 400, 'status must be approved, rejected, or pending');
    }

    const kycReason = kycStatus === 'rejected' ? String(rejectionReason || '').trim() || null : null;
    const [updatedKyc] = await travelsPrisma.$transaction([
      travelsPrisma.travelKyc.update({
        where: { travelPartnerId: partner.id },
        data: {
          kycStatus,
          rejectionReason: kycReason,
          reviewedAt: new Date(),
        },
      }),
      travelsPrisma.travelPartner.update({
        where: { id: partner.id },
        data: { onboardingStatus: kycStatus },
      }),
    ]);

    if (kycStatus === 'approved' || kycStatus === 'rejected') {
      await travelsPrisma.travelNotification.create({
        data: {
          travelPartnerId: partner.id,
          title: kycStatus === 'approved' ? 'KYC Approved' : 'KYC Rejected',
          message:
            kycStatus === 'approved'
              ? 'Your business KYC has been approved by CS Admin.'
              : `Your business KYC was rejected.${kycReason ? ` Reason: ${kycReason}` : ''}`,
        },
      });
    }

    return res.status(200).json({ ok: true, kyc: updatedKyc });
  } catch (error) {
    console.error('PATCH /api/cs/travels review error:', error);
    return sendError(res, 500, 'Failed to review travel partner item', error.message);
  }
}
