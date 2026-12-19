import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const DRIVER_TABLES = [
  'driver_profiles',
  'driver_kyc',
  'driver_bank_details',
  'driver_vehicles',
  'driver_documents',
];

/**
 * Subscribe to real-time driver/KYC/vehicle/document changes.
 * Uses Supabase Realtime (postgres_changes) when configured,
 * and falls back to SSE + visibility-aware polling on /api/drivers/stream.
 */
export function subscribeToDriverRealtime(onChange, { pollIntervalMs = 5000 } = {}) {
  let debounceTimer = null;
  const triggerSync = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onChange();
    }, 250);
  };

  // 1. Primary: Supabase Realtime Postgres Changes
  let channel = null;
  if (supabase) {
    channel = supabase.channel('happy-crew-drivers-realtime');
    for (const table of DRIVER_TABLES) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        triggerSync
      );
    }
    channel.subscribe();
  }

  // 2. Secondary: SSE + Polling fallback (works on Vercel without Supabase Realtime keys)
  let eventSource = null;
  if (typeof EventSource !== 'undefined' && !supabase) {
    try {
      eventSource = new EventSource(`${apiBaseUrl}/api/drivers/stream`);
      eventSource.addEventListener('snapshot', triggerSync);
    } catch {
      // ignore EventSource init failure
    }
  }

  const pollId = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (!supabase) {
      onChange();
    }
  }, pollIntervalMs);

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    clearInterval(pollId);
    if (eventSource) eventSource.close();
    if (channel && supabase) {
      supabase.removeChannel(channel);
    }
  };
}
