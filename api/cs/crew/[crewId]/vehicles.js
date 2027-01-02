import prisma from '../../../_lib/prisma.js';
import { requireAdmin } from '../../../_lib/adminAuth.js';
import { setCors, sendError } from '../../../_lib/cors.js';
import { findDriverByIdOrCrewId } from '../../../_lib/driverLookup.js';
import { mapVehicleToCrewVehicle, resolveDocUrlsMap } from '../../../_lib/mappers.js';
import {
  appendAuditLog,
  getReviewByDriverId,
  saveReview,
} from '../../../_lib/reviewStore.js';
import { sendPushNotificationToDriver } from '../../../_lib/pushNotifications.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  const { crewId } = req.query || {};
  if (!crewId) return sendError(res, 400, 'crewId is required');

  try {
    const driver = await findDriverByIdOrCrewId(String(crewId));
    if (!driver) return sendError(res, 404, 'Crew member not found');

    if (req.method === 'GET') {
      const [signedUrlMap, review] = await Promise.all([
        resolveDocUrlsMap(driver.documents || []),
        getReviewByDriverId(driver.id),
      ]);
      const vehicleReviews = review.rejectionDetails?.vehicles || {};
      const hasAnyPerVehicleReview = Object.keys(vehicleReviews).length > 0;
      const allVehicles = driver.vehicles || [];
      const rcVerified = Boolean(
        (driver.documents || []).find(
          (d) => (d.field === 'vehicle_rc' || d.field === 'vehicle_rc_front') && d.verified
        )
      );

      const vehicles = allVehicles.map((v, idx) => {
        const rev = vehicleReviews[v.id];
        let fallbackRev = rev;
        if (v.kycStatus === 'approved') {
          fallbackRev = { status: 'APPROVED', reason: '' };
        } else if (v.kycStatus === 'rejected') {
          fallbackRev = { status: 'REJECTED', reason: v.rejectionReason || rev?.reason || '' };
        } else if (
          !fallbackRev &&
          !hasAnyPerVehicleReview &&
          allVehicles.length === 1 &&
          (rcVerified || driver.onboardingStatus === 'approved')
        ) {
          fallbackRev = { status: 'APPROVED', reason: '' };
        }
        return mapVehicleToCrewVehicle(
          v,
          driver.documents || [],
          signedUrlMap,
          idx,
          fallbackRev || { status: 'PENDING', reason: '' }
        );
      });
      return res.status(200).json({ ok: true, vehicles });
    }

    if (req.method === 'PATCH') {
      const admin = await requireAdmin(req, res);
      if (!admin) return;

      const { vehicleId, status, reason = '' } = req.body || {};
      const idx = (driver.vehicles || []).findIndex((v) => v.id === vehicleId);
      const vehicle = idx >= 0 ? driver.vehicles[idx] : null;
      if (!vehicle) return sendError(res, 404, 'Vehicle not found');

      const verified = status === 'APPROVED';
      const nextDbKycStatus = verified ? 'approved' : 'rejected';
      const [prevReview] = await Promise.all([
        getReviewByDriverId(driver.id),
        prisma.driverVehicle.update({
          where: { id: vehicleId },
          data: {
            kycStatus: nextDbKycStatus,
            rejectionReason: verified ? null : reason || null,
          },
        }),
        prisma.driverDocument.updateMany({
          where: {
            driverId: driver.id,
            field: {
              in: [
                'vehicle_rc',
                'vehicle_rc_front',
                'vehicle_rc_back',
                'insurance_document',
                'pucc_document',
                'permit_document',
                'fitness_certificate',
                'vehicle_fitness_certificate',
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
          data: { verified },
        }),
      ]);

      const nextDetails = { ...(prevReview.rejectionDetails || {}) };
      const vehicleReviews = { ...(nextDetails.vehicles || {}) };
      vehicleReviews[vehicleId] = {
        status,
        reason: status === 'APPROVED' ? '' : reason,
        reviewedAt: new Date().toISOString(),
      };
      nextDetails.vehicles = vehicleReviews;
      if (status === 'APPROVED') {
        delete nextDetails.vehicle;
      } else if (reason) {
        nextDetails.vehicle = reason;
      }

      const vehicleLabel = `Vehicle ${String(vehicle.vehicleNumber ?? idx + 1).padStart(2, '0')}`;
      await Promise.all([
        saveReview(driver.id, prevReview.rejectionReason, nextDetails),
        appendAuditLog({
          admin,
          driverId: driver.id,
          crewId: driver.crewId || driver.id,
          fullName: driver.fullName,
          section: 'VEHICLE',
          action: status,
          reason: status === 'APPROVED' ? '' : reason,
        }),
        sendPushNotificationToDriver(driver.id, {
          title:
            status === 'APPROVED'
              ? `${vehicleLabel} Approved`
              : status === 'BLOCKED'
                ? `${vehicleLabel} Blocked`
                : `${vehicleLabel} Rejected`,
          body:
            status === 'APPROVED'
              ? `${vehicleLabel} KYC has been approved.`
              : reason
                ? `Reason: ${reason}`
                : `${vehicleLabel} status updated to ${status}.`,
          data: {
            type: 'vehicle',
            vehicleId,
            status,
          },
        }),
      ]);

      const signedUrlMap = await resolveDocUrlsMap(driver.documents || []);
      const mapped = mapVehicleToCrewVehicle(
        vehicle,
        driver.documents || [],
        signedUrlMap,
        idx,
        vehicleReviews[vehicleId]
      );
      return res.status(200).json({ ok: true, vehicle: mapped });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    return sendError(res, 500, 'Crew vehicles endpoint error', err.message);
  }
}
