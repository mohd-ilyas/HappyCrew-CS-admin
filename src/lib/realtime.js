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
  'cs_kyc_reviews',
];

/**
 * Subscribe to real-time driver/KYC/vehicle/document changes.
 * Combines Supabase Realtime (postgres_changes), SSE, window focus sync,
 * and a 4-second visibility-aware background sync so data always stays live
 * without manual page refreshes.
 */
export function subscribeToDriverRealtime(onChange, { pollIntervalMs = 4000 } = {}) {
  let debounceTimer = null;
  const triggerSync = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onChange();
    }, 200);
  };

  // 1. Supabase Realtime Postgres Changes (instant push when replication is enabled)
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

  // 2. SSE fallback if Supabase client is not configured
  let eventSource = null;
  if (typeof EventSource !== 'undefined' && !supabase) {
    try {
      eventSource = new EventSource(`${apiBaseUrl}/api/drivers/stream`);
      eventSource.addEventListener('snapshot', triggerSync);
    } catch {
      // ignore EventSource init failure
    }
  }

  // 3. Always-on visibility-aware background sync (works even if Supabase Replication isn't toggled on)
  const pollId = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    onChange();
  }, pollIntervalMs);

  const handleFocus = () => triggerSync();
  const handleVisibility = () => {
    if (document.visibilityState === 'visible') triggerSync();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', handleFocus);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    clearInterval(pollId);
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', handleFocus);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    if (eventSource) eventSource.close();
    if (channel && supabase) {
      supabase.removeChannel(channel);
    }
  };
}
