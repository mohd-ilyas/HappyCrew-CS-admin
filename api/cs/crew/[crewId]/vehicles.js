import prisma from '../../../_lib/prisma.js';
import { setCors, sendError } from '../../../_lib/cors.js';
import { findDriverByIdOrCrewId } from '../../../_lib/driverLookup.js';
import { mapVehicleToCrewVehicle, resolveDocUrlsMap } from '../../../_lib/mappers.js';
import {
  appendAuditLog,
  getReviewByDriverId,
  saveReview,
} from '../../../_lib/reviewStore.js';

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
        (driver.documents || []).find((d) => d.field === 'vehicle_rc' && d.verified)
      );

      const vehicles = allVehicles.map((v, idx) => {
        const rev = vehicleReviews[v.id];
        let fallbackRev = rev;
        if (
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
      const { vehicleId, status, reason = '' } = req.body || {};
      const idx = (driver.vehicles || []).findIndex((v) => v.id === vehicleId);
      const vehicle = idx >= 0 ? driver.vehicles[idx] : null;
      if (!vehicle) return sendError(res, 404, 'Vehicle not found');

      const verified = status === 'APPROVED';
      const [prevReview] = await Promise.all([
        getReviewByDriverId(driver.id),
        prisma.driverDocument.updateMany({
          where: {
            driverId: driver.id,
            field: {
              in: [
                'vehicle_rc',
                'insurance_document',
                'pucc_document',
                'permit_document',
                'fitness_certificate',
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
      };
      nextDetails.vehicles = vehicleReviews;
      if (status === 'APPROVED') {
        delete nextDetails.vehicle;
      } else if (reason) {
        nextDetails.vehicle = reason;
      }

      await Promise.all([
        saveReview(driver.id, prevReview.rejectionReason, nextDetails),
        appendAuditLog({
          driverId: driver.id,
          crewId: driver.crewId || driver.id,
          fullName: driver.fullName,
          section: 'VEHICLE',
          action: status,
          reason: status === 'APPROVED' ? '' : reason,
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
