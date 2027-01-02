import { setCors, sendError } from '../../_lib/cors.js';
import { createAdminToken } from '../../_lib/adminAuth.js';
import { authenticateAdmin } from '../../_lib/adminStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  if (req.method !== 'POST') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    const { username, password, role } = req.body || {};
    const result = await authenticateAdmin(username, password, role);
    if (!result.ok) {
      return sendError(res, 401, result.error || 'Invalid credentials');
    }
    return res.status(200).json({
      ok: true,
      user: { ...result.user, token: createAdminToken(result.user.id) },
    });
  } catch (err) {
    return sendError(res, 500, 'Login failed', err.message);
  }
}
