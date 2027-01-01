import prisma from '../../_lib/prisma.js';
import { setCors, sendError } from '../../_lib/cors.js';
import { DRIVER_FULL_INCLUDE, findDriverByIdOrCrewId, findReferrer } from '../../_lib/driverLookup.js';
import { mapDriverToKycRecord, resolveDocUrlsMap } from '../../_lib/mappers.js';
import { appendAuditLog, getReviewByDriverId, saveReview } from '../../_lib/reviewStore.js';
import { sendPushNotificationToDriver } from '../../_lib/pushNotifications.js';

async function getReferralInfo(driver) {
  const referrer = await findReferrer(driver);
  if (!referrer) return { referredBy: (driver.referralCode || '').trim(), referredPersonStatus: '' };
  const { rejectionDetails } = await getReviewByDriverId(referrer.id);
  return {
    referredBy: `${referrer.crewId || referrer.id} (${(referrer.fullName || '').toUpperCase()})`,
    referredPersonStatus: rejectionDetails?.accountDeleted
      ? 'DELETED'
      : rejectionDetails?.blocked
        ? 'BLOCKED'
        : 'ACTIVE',
  };
}

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  const { crewId } = req.query || {};
  if (!crewId) return sendError(res, 400, 'crewId is required');

  try {
    const driver = await findDriverByIdOrCrewId(String(crewId));
    if (!driver) return sendError(res, 404, `Driver not found for ${crewId}`);

    if (req.method === 'GET') {
      const [signedUrlMap, review, referralInfo] = await Promise.all([
        resolveDocUrlsMap(driver.documents || []),
        getReviewByDriverId(driver.id),
        getReferralInfo(driver),
      ]);
      return res.status(200).json({
        ok: true,
        record: { ...mapDriverToKycRecord({ ...driver, ...review }, signedUrlMap), ...referralInfo },
      });
    }

    if (req.method === 'PATCH') {
      const { section, status, reason = '', vehicleId } = req.body || {};
      const isApproved = status === 'APPROVED';
      const isRejected = status === 'REJECTED';

      const prevReview = await getReviewByDriverId(driver.id);
      if (prevReview.rejectionDetails?.accountDeleted) {
        return sendError(
          res,
          403,
          'Cannot approve or reject KYC for a deleted account.'
        );
      }
      if (prevReview.rejectionDetails?.blocked) {
        return sendError(
          res,
          403,
          'Cannot approve or reject KYC while the account is blocked. Unblock the account first.'
        );
      }

      const isPersonalApproved = Boolean(
        driver.kyc && (driver.kyc.verified || driver.kyc.kycStatus === 'approved')
      );
      if ((section === 'bank' || section === 'vehicle') && !isPersonalApproved) {
        return sendError(
          res,
          400,
          'Personal KYC needs to be approved before approving or rejecting Bank KYC or Vehicle KYC.'
        );
      }

      const targetVehicleId = vehicleId || driver.vehicles?.[0]?.id;

      await Promise.all([
        (section === 'personal' || (!section && isRejected)) && driver.kyc
          ? prisma.driverKyc.update({
              where: { driverId: driver.id },
              data: {
                verified: isApproved,
                kycStatus: isApproved ? 'approved' : 'rejected',
                rejectionReason: isRejected ? reason || null : null,
              },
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
              data: {
                locked: isApproved,
                kycStatus: isApproved ? 'approved' : 'rejected',
                rejectionReason: isRejected ? reason || null : null,
              },
            })
          : Promise.resolve(),
        section === 'vehicle' && targetVehicleId
          ? prisma.driverVehicle.update({
              where: { id: targetVehicleId },
              data: {
                kycStatus: isApproved ? 'approved' : 'rejected',
                rejectionReason: isRejected ? reason || null : null,
              },
            })
          : Promise.resolve(),
        section === 'vehicle'
          ? prisma.driverDocument.updateMany({
              where: {
                driverId: driver.id,
                field: {
                  in: [
                    'vehicle_rc',
                    'vehicle_rc_front',
                    'vehicle_rc_back',
                    'fitness_certificate',
                    'vehicle_fitness_certificate',
                    'insurance_document',
                    'pucc_document',
                    'permit_document',
                    'vehicle_front',
                    'vehicle_back',
                    'vehicle_left',
                    'vehicle_right',
                    'vehicle_with_rider',
                    'vehicle_inside_photo',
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

      const existingDetails = { ...(prevReview.rejectionDetails || {}) };
      const sectionKey = section || 'overall';
      const reviewedAtIso = new Date().toISOString();

      if (section === 'personal') {
        existingDetails.personalReviewedAt = reviewedAtIso;
      } else if (section === 'bank') {
        existingDetails.bankReviewedAt = reviewedAtIso;
      } else if (section === 'vehicle') {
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
        delete existingDetails.overall;
      }

      let nextOnboarding = refreshed.onboardingStatus;
      if (isRejected) {
        nextOnboarding = 'rejected';
      } else if (!section && isApproved) {
        nextOnboarding = 'approved';
      } else {
        const kycDone =
          !refreshed.kyc || refreshed.kyc.verified || refreshed.kyc.kycStatus === 'approved';
        const bankDone =
          !refreshed.bank || refreshed.bank.locked || refreshed.bank.kycStatus === 'approved';
        const vehicleReviews = existingDetails.vehicles || {};
        const allVehiclesApproved =
          (refreshed.vehicles || []).length === 0 ||
          (refreshed.vehicles || []).every(
            (v) =>
              v.kycStatus === 'approved' || vehicleReviews[v.id]?.status === 'APPROVED'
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

      const sectionTitle =
        section === 'personal'
          ? 'Personal KYC'
          : section === 'bank'
            ? 'Bank KYC'
            : section === 'vehicle'
              ? 'Vehicle KYC'
              : 'KYC';
      const pushTitle = isApproved
        ? `${sectionTitle} Approved`
        : `${sectionTitle} Rejected`;
      const pushBody = isApproved
        ? nextOnboarding === 'approved'
          ? `Your ${sectionTitle} has been approved. All required KYCs are verified — you're ready to go online!`
          : `Your ${sectionTitle} has been approved.`
        : reason
          ? `Reason: ${reason}`
          : `Your ${sectionTitle} was rejected. Please review and resubmit.`;

      await Promise.all([
        saveReview(driver.id, combinedReason, existingDetails),
        appendAuditLog({
          driverId: driver.id,
          crewId: driver.crewId || driver.id,
          fullName: driver.fullName,
          section: sectionKey,
          action: status || (isApproved ? 'APPROVED' : 'REJECTED'),
          reason: isRejected ? reason : '',
        }),
        sendPushNotificationToDriver(driver.id, {
          title: pushTitle,
          body: pushBody,
          data: {
            type: 'kyc',
            section: sectionKey,
            status: isApproved ? 'APPROVED' : 'REJECTED',
            ...(targetVehicleId ? { vehicleId: targetVehicleId } : {}),
          },
        }),
      ]);

      const finalDriver = await prisma.driverProfile.update({
        where: { id: driver.id },
        data: {
          onboardingStatus: nextOnboarding,
          ...(isRejected ? { isOnline: false } : {}),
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
