import prisma from '../../../_lib/prisma.js';
import { requireAdmin } from '../../../_lib/adminAuth.js';
import { setCors, sendError } from '../../../_lib/cors.js';
import { DRIVER_FULL_INCLUDE, findDriverByIdOrCrewId } from '../../../_lib/driverLookup.js';
import { mapDriverToCrewRow } from '../../../_lib/mappers.js';
import {
  appendAuditLog,
  getReviewByDriverId,
  saveReview,
} from '../../../_lib/reviewStore.js';
import { sendPushNotificationToDriver } from '../../../_lib/pushNotifications.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PATCH') {
    return sendError(res, 405, 'Method not allowed');
  }

  const { crewId } = req.query || {};
  if (!crewId) return sendError(res, 400, 'crewId is required');

  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const driver = await findDriverByIdOrCrewId(String(crewId));
    if (!driver) return sendError(res, 404, 'Crew member not found');

    const prevReview = await getReviewByDriverId(driver.id);
    const prevDetails = { ...(prevReview.rejectionDetails || {}) };
    if (prevDetails.accountDeleted) {
      return sendError(res, 400, 'Deleted accounts cannot be blocked or unblocked.');
    }
    const currentlyBlocked = Boolean(prevDetails.blocked);

    const requestedStatus = req.body?.status;
    const nextBlocked =
      requestedStatus === 'BLOCKED'
        ? true
        : requestedStatus === 'ACTIVE'
          ? false
          : !currentlyBlocked;

    const reason = nextBlocked ? String(req.body?.reason || '').trim() : '';

    prevDetails.blocked = nextBlocked;
    if (nextBlocked) {
      prevDetails.blockReason = reason;
    } else {
      delete prevDetails.blockReason;
    }

    const [updated] = await Promise.all([
      prisma.driverProfile.update({
        where: { id: driver.id },
        data: nextBlocked ? { isOnline: false } : {},
        include: DRIVER_FULL_INCLUDE,
      }),
      saveReview(driver.id, prevReview.rejectionReason, prevDetails),
      appendAuditLog({
        admin,
        driverId: driver.id,
        crewId: driver.crewId || driver.id,
        fullName: driver.fullName,
        section: 'ACCOUNT',
        action: nextBlocked ? 'BLOCKED' : 'UNBLOCKED',
        reason,
      }),
      sendPushNotificationToDriver(driver.id, {
        title: nextBlocked ? 'Account Blocked' : 'Account Reactivated',
        body: nextBlocked
          ? reason
            ? `Your account has been blocked. Reason: ${reason}`
            : 'Your account has been blocked by Happy Crew support.'
          : 'Your Happy Crew account has been unblocked.',
        data: {
          type: 'account_status',
          status: nextBlocked ? 'BLOCKED' : 'ACTIVE',
        },
      }),
    ]);

    return res.status(200).json({
      ok: true,
      isBlocked: nextBlocked,
      blockReason: reason,
      crew: mapDriverToCrewRow({
        ...updated,
        rejectionReason: prevReview.rejectionReason,
        rejectionDetails: prevDetails,
      }),
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to toggle crew status', err.message);
  }
}
