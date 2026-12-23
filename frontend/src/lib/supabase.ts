import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const supabasePublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

const isPlaceholderKey =
  !supabasePublishableKey ||
  supabasePublishableKey.includes('YOUR_') ||
  supabasePublishableKey === 'placeholder';

const isValidUrl =
  supabaseUrl.startsWith('https://') &&
  !supabaseUrl.includes('YOUR_PROJECT_REF');

/** True only when both a valid Supabase project URL and real publishable key are configured. */
export const isSupabaseConfigured: boolean = isValidUrl && !isPlaceholderKey;

/**
 * Single reusable Supabase browser client for React + Vite.
 * Uses only the public/publishable key — NEVER a service_role key.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'smartfood_ai_supabase_auth',
      },
    })
  : null;

/** Throws a clear, beginner-friendly error when a Supabase operation runs before `.env.local` is configured. */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured yet. Add your real VITE_SUPABASE_PUBLISHABLE_KEY to frontend/.env.local and restart Vite.'
    );
  }
  return supabase;
}
