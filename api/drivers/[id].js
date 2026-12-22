import prisma from '../_lib/prisma.js';
import { setCors, sendError } from '../_lib/cors.js';
import { requireAdmin } from '../_lib/auth.js';
import { DRIVER_FULL_INCLUDE, findDriverByIdOrCrewId } from '../_lib/driverLookup.js';
import { mapDriverToKycRecord } from '../_lib/mappers.js';
import { getReviewByDriverId } from '../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { id } = req.query || {};
  if (!id) return sendError(res, 400, 'Driver id or crewId is required');

  try {
    const existing = await findDriverByIdOrCrewId(String(id));
    if (!existing) return sendError(res, 404, 'Driver not found');

    if (req.method === 'GET') {
      const review = await getReviewByDriverId(existing.id);
      const details = review.rejectionDetails || {};
      const isBlocked = Boolean(details.blocked);
      const mapped = mapDriverToKycRecord({
        ...existing,
        rejectionReason: review.rejectionReason || '',
        rejectionDetails: details,
      });
      const vehicleStatuses = {};
      for (const v of mapped.vehiclesList || []) {
        vehicleStatuses[v.vehicleId] = { status: v.status, reason: v.reason };
      }
      const vehiclesWithStatus = (existing.vehicles || []).map((v) => {
        const match = (mapped.vehiclesList || []).find((m) => m.vehicleId === v.id);
        return {
          ...v,
          status: match?.status || 'PENDING',
          reason: match?.reason || '',
        };
      });
      return res.status(200).json({
        ok: true,
        isBlocked,
        blockReason: details.blockReason || null,
        canResubmit: existing.onboardingStatus === 'rejected',
        resubmitEnabled: existing.onboardingStatus === 'rejected',
        rejectionReason: review.rejectionReason || null,
        rejectionDetails: details,
        personalStatus: mapped.personalStatus,
        bankStatus: mapped.bankStatus,
        vehicleStatus: mapped.vehicleStatus,
        kycStatuses: {
          personal: mapped.personalStatus,
          bank: mapped.bankStatus,
          vehicle: mapped.vehicleStatus,
          vehicles: vehicleStatuses,
        },
        vehicleStatuses,
        driver: {
          ...existing,
          vehicles: vehiclesWithStatus,
          isBlocked,
          blockReason: details.blockReason || null,
          rejectionReason: review.rejectionReason || null,
          rejectionDetails: details,
          personalStatus: mapped.personalStatus,
          bankStatus: mapped.bankStatus,
          vehicleStatus: mapped.vehicleStatus,
        },
      });
    }

    if (req.method === 'PATCH') {
      const { onboardingStatus, isOnline, crewId } = req.body || {};
      const data = {};
      if (onboardingStatus !== undefined) data.onboardingStatus = onboardingStatus;
      if (isOnline !== undefined) data.isOnline = Boolean(isOnline);
      if (crewId !== undefined) data.crewId = crewId;

      const updated = await prisma.driverProfile.update({
        where: { id: existing.id },
        data,
        include: DRIVER_FULL_INCLUDE,
      });

      return res.status(200).json({
        ok: true,
        driver: updated,
      });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    return sendError(res, 500, 'Driver endpoint error', err.message);
  }
}
