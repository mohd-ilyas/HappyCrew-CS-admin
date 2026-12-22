import prisma from '../../../_lib/prisma.js';
import { setCors, sendError } from '../../../_lib/cors.js';
import { requireAdmin } from '../../../_lib/auth.js';
import { DRIVER_FULL_INCLUDE, findDriverByIdOrCrewId } from '../../../_lib/driverLookup.js';
import { mapDriverToCrewRow } from '../../../_lib/mappers.js';
import {
  appendAuditLog,
  getReviewByDriverId,
  saveReview,
} from '../../../_lib/reviewStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'PATCH') {
    return sendError(res, 405, 'Method not allowed');
  }

  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const { crewId } = req.query || {};
  if (!crewId) return sendError(res, 400, 'crewId is required');

  try {
    const driver = await findDriverByIdOrCrewId(String(crewId));
    if (!driver) return sendError(res, 404, 'Crew member not found');

    const prevReview = await getReviewByDriverId(driver.id);
    const prevDetails = { ...(prevReview.rejectionDetails || {}) };
    const currentlyBlocked = Boolean(prevDetails.blocked);

    const requestedStatus = req.body?.status;
    const nextBlocked =
      requestedStatus === 'BLOCKED'
        ? true
        : requestedStatus === 'ACTIVE'
          ? false
          : !currentlyBlocked;

    const reason = String(req.body?.reason || '').trim();
    if (nextBlocked && !reason) {
      return sendError(res, 400, 'A non-empty block reason is required.', 'BLOCK_REASON_REQUIRED');
    }

    const nowIso = new Date().toISOString();
    const adminIdentity = admin.email || admin.name || admin.id;
    const history = Array.isArray(prevDetails.blockHistory) ? [...prevDetails.blockHistory] : [];

    prevDetails.blocked = nextBlocked;
    if (nextBlocked) {
      prevDetails.blockReason = reason;
      prevDetails.blockedAt = nowIso;
      prevDetails.blockedBy = adminIdentity;
      history.push({
        action: 'BLOCKED',
        reason,
        at: nowIso,
        by: adminIdentity,
      });
    } else {
      delete prevDetails.blockReason;
      prevDetails.unblockedAt = nowIso;
      prevDetails.unblockedBy = adminIdentity;
      history.push({
        action: 'UNBLOCKED',
        reason: reason || 'Unblocked by CS Admin',
        at: nowIso,
        by: adminIdentity,
      });
    }
    prevDetails.blockHistory = history;

    const [updated] = await Promise.all([
      prisma.driverProfile.update({
        where: { id: driver.id },
        data: nextBlocked ? { isOnline: false } : {},
        include: DRIVER_FULL_INCLUDE,
      }),
      saveReview(driver.id, prevReview.rejectionReason, prevDetails),
      appendAuditLog({
        driverId: driver.id,
        crewId: driver.crewId || driver.id,
        fullName: driver.fullName,
        section: 'ACCOUNT',
        action: nextBlocked ? 'BLOCKED' : 'UNBLOCKED',
        reason: `[${adminIdentity}] ${reason}`.trim(),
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
