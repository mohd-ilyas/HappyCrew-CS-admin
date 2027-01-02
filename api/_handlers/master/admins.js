import { setCors, sendError } from '../../_lib/cors.js';
import { requireAdmin } from '../../_lib/adminAuth.js';
import { formatAuditLog, getAuditLogs } from '../../_lib/reviewStore.js';
import {
  changeCsAdminPassword,
  createCsAdmin,
  deleteCsAdmin,
  getCsAdminPassword,
  listCsAdmins,
  toggleCsAdminStatus,
} from '../../_lib/adminStore.js';

export default async function handler(req, res) {
  if (setCors(req, res)) return;

  try {
    if (!(await requireAdmin(req, res, 'MASTER_ADMIN'))) return;

    if (req.method === 'GET') {
      const { scope, id, admin, crew } = req.query || {};
      // Logs and passwords share this route to stay within Vercel's function limit
      if (scope === 'logs') {
        const logs = await getAuditLogs({ limit: 1000, admin, crew });
        return res.status(200).json({ ok: true, logs: logs.map(formatAuditLog) });
      }
      if (scope === 'password') {
        if (!id) return sendError(res, 400, 'Admin id is required');
        return res.status(200).json({ ok: true, password: await getCsAdminPassword(id) });
      }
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
      if (req.body?.password !== undefined) {
        await changeCsAdminPassword(id, req.body.password);
        return res.status(200).json({ ok: true, id });
      }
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
