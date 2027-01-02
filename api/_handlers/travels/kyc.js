import travelsPrisma from '../../_lib/travelsPrisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';

const BUSINESS_TYPE_MAP = {
  'Sole Proprietorship': 'sole_proprietorship',
  'Limited Liability Partnership [LLP]': 'llp',
  'Private Limited [PVT LTD]': 'pvt_ltd',
  Others: 'others',
  sole_proprietorship: 'sole_proprietorship',
  llp: 'llp',
  pvt_ltd: 'pvt_ltd',
  others: 'others',
};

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

    const mappedBusinessType = BUSINESS_TYPE_MAP[String(businessType || '').trim()] || 'others';
    const cleanLocation = travelsLocation ? String(travelsLocation).trim() : null;

    const kyc = await travelsPrisma.$transaction(async (tx) => {
      const upserted = await tx.travelKyc.upsert({
        where: { travelPartnerId: partner.id },
        create: {
          travelPartnerId: partner.id,
          businessType: mappedBusinessType,
          otherBusinessType: otherBusinessType ? String(otherBusinessType).trim() : null,
          incorporationCert: incorporationCertificate ? String(incorporationCertificate).trim() : null,
          businessPan: businessPan ? String(businessPan).trim() : null,
          gstinNumber: gstinNumber ? String(gstinNumber).trim() : null,
          gstCert: gstCertificate ? String(gstCertificate).trim() : null,
          travelsLocation: cleanLocation,
          kycStatus: 'pending',
          rejectionReason: null,
        },
        update: {
          businessType: mappedBusinessType,
          otherBusinessType: otherBusinessType ? String(otherBusinessType).trim() : null,
          incorporationCert: incorporationCertificate ? String(incorporationCertificate).trim() : null,
          businessPan: businessPan ? String(businessPan).trim() : null,
          gstinNumber: gstinNumber ? String(gstinNumber).trim() : null,
          gstCert: gstCertificate ? String(gstCertificate).trim() : null,
          travelsLocation: cleanLocation,
          kycStatus: 'pending',
          rejectionReason: null,
        },
      });

      await tx.travelPartner.update({
        where: { id: partner.id },
        data: {
          location: cleanLocation || partner.location,
          onboardingStatus: 'pending',
        },
      });

      return upserted;
    });

    return res.status(200).json({
      success: true,
      kycStatus: kyc.kycStatus,
    });
  } catch (err) {
    console.error('PUT /api/travels/kyc error:', err);
    return sendError(res, 500, 'Failed to save travel KYC', err.message);
  }
}
