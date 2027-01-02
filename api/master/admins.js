import { setCors, sendError } from '../_lib/cors.js';
import {
  createCsAdmin,
  deleteCsAdmin,
  listCsAdmins,
  toggleCsAdminStatus,
} from '../_lib/adminStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  try {
    if (req.method === 'GET') {
      const admins = await listCsAdmins();
      return res.status(200).json({ ok: true, admins });
    }

    if (req.method === 'POST') {
      const admin = await createCsAdmin(req.body || {});
      return res.status(201).json({ ok: true, admin });
    }

    if (req.method === 'PATCH') {
      const id = req.body?.id || req.query?.id;
      if (!id) return sendError(res, 400, 'Admin id is required');
      const admin = await toggleCsAdminStatus(id);
      return res.status(200).json({ ok: true, admin });
    }

    if (req.method === 'DELETE') {
      const id = req.query?.id || req.body?.id;
      if (!id) return sendError(res, 400, 'Admin id is required');
      await deleteCsAdmin(id);
      return res.status(200).json({ ok: true, id });
    }

    return sendError(res, 405, 'Method not allowed');
  } catch (err) {
    return sendError(res, 500, err.message || 'Manage admins error');
  }
}
