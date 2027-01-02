import { setCors, sendError } from '../../_lib/cors.js';
import { requireTravelPartner } from '../../_lib/travelAuth.js';
import { formatTravelProfile } from '../../_lib/travelStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'GET') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const partner = await requireTravelPartner(req, res);
    if (!partner) return;
    return res.status(200).json(formatTravelProfile(partner));
  } catch (err) {
    console.error('GET /api/travels/profile error:', err);
    return sendError(res, 500, 'Failed to fetch travel profile', err.message);
  }
}
