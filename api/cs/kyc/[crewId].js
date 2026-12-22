import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { requireAdmin } from '../../_lib/auth.js';
import { DRIVER_FULL_INCLUDE, findDriverByIdOrCrewId } from '../../_lib/driverLookup.js';
import {
  mapDriverToApprovedCrewRecord,
  mapDriverToKycRecord,
  resolveDocUrlsMap,
} from '../../_lib/mappers.js';
import { appendAuditLog, getReviewByDriverId, saveReview } from '../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { crewId } = req.query || {};
  if (!crewId) return sendError(res, 400, 'crewId is required');

  try {
    const driver = await findDriverByIdOrCrewId(String(crewId));
    if (!driver) return sendError(res, 404, `Driver not found for ${crewId}`);

    if (req.method === 'GET') {
      const [signedUrlMap, review] = await Promise.all([
        resolveDocUrlsMap(driver.documents || []),
        getReviewByDriverId(driver.id),
      ]);
      const fullRecord = mapDriverToKycRecord({ ...driver, ...review }, signedUrlMap);
      if (req.query?.scope === 'approved') {
        const approvedRecord = mapDriverToApprovedCrewRecord(fullRecord);
        if (!approvedRecord) {
          return res.status(404).json({
            ok: false,
            code: 'PERSONAL_KYC_NOT_APPROVED',
            error: 'Crew Data is only available after Personal KYC is approved.',
          });
        }
        return res.status(200).json({ ok: true, record: approvedRecord });
      }
      return res.status(200).json({
        ok: true,
        record: fullRecord,
      });
    }

    if (req.method === 'PATCH') {
      const { section, status, reason = '', vehicleId } = req.body || {};
      const isApproved = status === 'APPROVED';
      const isRejected = status === 'REJECTED';

      const prevReview = await getReviewByDriverId(driver.id);
      const existingDetails = { ...(prevReview.rejectionDetails || {}) };

      if (existingDetails.blocked) {
        return res.status(403).json({
          ok: false,
          code: 'ACCOUNT_BLOCKED',
          error: 'Account is blocked. Unblock before reviewing KYC.',
        });
      }

      if ((section === 'bank' || section === 'vehicle') && !driver.kyc?.verified) {
        return res.status(409).json({
          ok: false,
          code: 'PERSONAL_KYC_REQUIRED',
          error: 'First approve Personal KYC to proceed with Bank KYC or Vehicle KYC review.',
        });
      }

      await Promise.all([
        (section === 'personal' || (!section && isRejected)) && driver.kyc
          ? prisma.driverKyc.update({
              where: { driverId: driver.id },
              data: { verified: isApproved },
            })
          : Promise.resolve(),
        (section === 'personal' || (!section && isRejected)) && driver.kyc
          ? prisma.driverDocument.updateMany({
              where: {
                driverId: driver.id,
                field: {
                  in: [
                    'aadhaar_front',
                    'aadhaar_back',
                    'pan_front',
                    'pan_back',
                    'driving_license_front',
                    'driving_license_back',
                    'fitness_certificate',
                    'police_noc',
                    'profile_photo',
                  ],
                },
              },
              data: { verified: isApproved },
            })
          : Promise.resolve(),
        (section === 'bank' || (!section && isRejected)) && driver.bank
          ? prisma.driverBankDetails.update({
              where: { driverId: driver.id },
              data: { locked: isApproved },
            })
          : Promise.resolve(),
        section === 'vehicle'
          ? prisma.driverDocument.updateMany({
              where: {
                driverId: driver.id,
                field: {
                  in: [
                    'vehicle_rc',
                    'fitness_certificate',
                    'insurance_document',
                    'pucc_document',
                    'permit_document',
                    'vehicle_front',
                    'vehicle_back',
                    'vehicle_left',
                    'vehicle_right',
                    'vehicle_with_rider',
                    'number_plate_photo',
                    'rental_agreement',
                  ],
                },
              },
              data: { verified: isApproved },
            })
          : Promise.resolve(),
      ]);

      // Refresh driver to compute overall onboardingStatus
      const refreshed = await prisma.driverProfile.findUnique({
        where: { id: driver.id },
        include: DRIVER_FULL_INCLUDE,
      });
      const sectionKey = section || 'overall';
      const reviewedAtIso = new Date().toISOString();

      if (section === 'personal') {
        existingDetails.personalReviewedAt = reviewedAtIso;
      } else if (section === 'bank') {
        existingDetails.bankReviewedAt = reviewedAtIso;
      } else if (section === 'vehicle') {
        const targetVehicleId = vehicleId || refreshed.vehicles?.[0]?.id;
        if (targetVehicleId) {
          const vehicleReviews = { ...(existingDetails.vehicles || {}) };
          vehicleReviews[targetVehicleId] = {
            status: isApproved ? 'APPROVED' : 'REJECTED',
            reason: isRejected ? reason : '',
            reviewedAt: reviewedAtIso,
          };
          existingDetails.vehicles = vehicleReviews;
        }
      }
      if (isRejected && reason) {
        existingDetails[sectionKey] = reason;
      } else if (isApproved) {
        delete existingDetails[sectionKey];
      }

      let nextOnboarding = refreshed.onboardingStatus;
      if (isRejected) {
        nextOnboarding = 'rejected';
      } else if (!section && isApproved) {
        nextOnboarding = 'approved';
      } else {
        const kycDone = !refreshed.kyc || refreshed.kyc.verified;
        const bankDone = !refreshed.bank || refreshed.bank.locked;
        const vehicleReviews = existingDetails.vehicles || {};
        const allVehiclesApproved =
          (refreshed.vehicles || []).length === 0 ||
          (refreshed.vehicles || []).every(
            (v) => vehicleReviews[v.id]?.status === 'APPROVED'
          );
        if (kycDone && bankDone && allVehiclesApproved && isApproved) {
          nextOnboarding = 'approved';
        } else {
          nextOnboarding = 'pending_verification';
        }
      }

      const combinedReason = Object.entries(existingDetails)
        .filter(([, val]) => Boolean(val))
        .map(([k, val]) => `${k.toUpperCase()}: ${val}`)
        .join(' | ');

      const canGoOnlineAfter =
        !existingDetails.blocked &&
        Boolean(refreshed.kyc?.verified) &&
        Boolean(refreshed.bank?.locked) &&
        (refreshed.vehicles || []).some(
          (v) => (existingDetails.vehicles || {})[v.id]?.status === 'APPROVED'
        );

      await Promise.all([
        saveReview(driver.id, combinedReason, existingDetails),
        appendAuditLog({
          driverId: driver.id,
          crewId: driver.crewId || driver.id,
          fullName: driver.fullName,
          section: sectionKey,
          action: status || (isApproved ? 'APPROVED' : 'REJECTED'),
          reason: `[${admin.email || admin.id}] ${isRejected ? reason : ''}`.trim(),
        }),
      ]);

      const finalDriver = await prisma.driverProfile.update({
        where: { id: driver.id },
        data: {
          onboardingStatus: nextOnboarding,
          ...(!canGoOnlineAfter ? { isOnline: false } : {}),
        },
        include: DRIVER_FULL_INCLUDE,
      });

      const signedUrlMap = await resolveDocUrlsMap(finalDriver.documents || []);
      return res.status(200).json({
        ok: true,
        canResubmit: finalDriver.onboardingStatus === 'rejected',
        resubmitEnabled: finalDriver.onboardingStatus === 'rejected',
        record: mapDriverToKycRecord(
          {
            ...finalDriver,
            rejectionReason: combinedReason,
            rejectionDetails: existingDetails,
          },
          signedUrlMap
        ),
      });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    return sendError(res, 500, 'KYC endpoint error', err.message);
  }
}
