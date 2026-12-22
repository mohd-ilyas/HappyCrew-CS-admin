import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { sendError } from './cors.js';

let supabaseAuthClient = null;

function getSupabaseAuthClient() {
  if (supabaseAuthClient) return supabaseAuthClient;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    '';
  if (!url || !key) return null;
  supabaseAuthClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabaseAuthClient;
}

function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies the CS Admin request using either a configured x-admin-key
 * or a Supabase Bearer JWT belonging to a user with role === 'admin'.
 */
export async function requireAdmin(req, res) {
  const configuredKey = (process.env.ADMIN_API_KEY || '').trim();
  const headerKey = String(req.headers['x-admin-key'] || '').trim();
  if (configuredKey && headerKey && safeEqual(headerKey, configuredKey)) {
    return {
      id: 'service-admin-key',
      email: 'admin-key@internal',
      name: 'CS Admin (API Key)',
    };
  }

  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) {
    sendError(res, 401, 'Admin authentication required', 'ADMIN_AUTH_REQUIRED');
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    sendError(res, 401, 'Admin authentication required', 'ADMIN_AUTH_REQUIRED');
    return null;
  }

  const supabase = getSupabaseAuthClient();
  if (!supabase) {
    sendError(
      res,
      503,
      'Supabase authentication is not configured on the CS Admin server.',
      'AUTH_NOT_CONFIGURED'
    );
    return null;
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    sendError(res, 401, 'Invalid or expired admin session', 'INVALID_ADMIN_SESSION');
    return null;
  }

  const role =
    data.user.app_metadata?.role ||
    data.user.user_metadata?.role ||
    null;

  if (role !== 'admin') {
    sendError(
      res,
      403,
      'Administrator role is required to access this resource.',
      'ADMIN_ROLE_REQUIRED'
    );
    return null;
  }

  return {
    id: data.user.id,
    email: data.user.email || '',
    name:
      data.user.user_metadata?.full_name ||
      data.user.user_metadata?.name ||
      data.user.email ||
      data.user.id,
  };
}
