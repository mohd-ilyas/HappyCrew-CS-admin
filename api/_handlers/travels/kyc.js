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

    const {
      businessType,
      otherBusinessType,
      incorporationCertificate,
      businessPan,
      gstinNumber,
      gstCertificate,
      travelsLocation,
    } = req.body || {};

    const updated = await prisma.travelPartner.update({
      where: { id: partner.id },
      data: {
        businessType: businessType ? String(businessType).trim() : partner.businessType,
        otherBusinessType: otherBusinessType ? String(otherBusinessType).trim() : null,
        incorporationCert: incorporationCertificate ? String(incorporationCertificate).trim() : partner.incorporationCert,
        businessPan: businessPan ? String(businessPan).trim() : partner.businessPan,
        gstinNumber: gstinNumber ? String(gstinNumber).trim() : partner.gstinNumber,
        gstCert: gstCertificate ? String(gstCertificate).trim() : partner.gstCert,
        travelsLocation: travelsLocation ? String(travelsLocation).trim() : partner.travelsLocation,
        kycStatus: 'pending',
      },
    });

    return res.status(200).json({
      ok: true,
      success: true,
      kycStatus: updated.kycStatus,
    });
  } catch (err) {
    console.error('PUT /api/travels/kyc error:', err);
    return sendError(res, 500, 'Failed to save travel KYC', err.message);
  }
}
