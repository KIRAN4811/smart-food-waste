import { requireSupabase } from '../../lib/supabase';
import type { OrganizationType } from '../../types';

export interface SupabaseProfile {
  id: string;
  business_id: number;
  full_name: string;
  email: string;
  portal_type: OrganizationType;
  role: 'admin' | 'manager' | 'staff';
  phone: string;
  designation: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupabaseSignUpInput {
  email: string;
  password: string;
  full_name: string;
  business_name: string;
  portal_type: OrganizationType;
  phone?: string;
  designation?: string;
}

export const supabaseAuthService = {
  /** Create a Supabase Auth user + linked business & profile atomically via RPC. */
  async signUpForPortal(input: SupabaseSignUpInput) {
    const sb = requireSupabase();
    const { data, error } = await sb.auth.signUp({
      email: input.email.trim().toLowerCase(),
      password: input.password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Could not create account.');
    }

    if (!data.session) {
      return {
        needsEmailConfirmation: true as const,
        user: data.user,
        session: null,
        profile: null,
      };
    }

    const { data: profile, error: rpcError } = await sb.rpc('register_business_profile', {
      p_business_name: input.business_name.trim(),
      p_portal_type: input.portal_type,
      p_full_name: input.full_name.trim(),
      p_phone: input.phone?.trim() ?? '',
      p_designation: input.designation?.trim() ?? '',
    });
    if (rpcError) {
      throw new Error(rpcError.message);
    }

    return {
      needsEmailConfirmation: false as const,
      user: data.user,
      session: data.session,
      profile: profile as SupabaseProfile,
    };
  },

  /** Sign in with Supabase Auth and verify the user's assigned portal & active status. */
  async signInForPortal(email: string, password: string, expectedPortal: OrganizationType) {
    const sb = requireSupabase();
    const { data, error } = await sb.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid email or password.');
    }

    const profile = await this.getProfile(data.user.id);
    if (!profile || !profile.is_active) {
      await sb.auth.signOut();
      throw new Error('Your account is inactive or missing a valid SmartFood AI profile.');
    }
    if (profile.portal_type !== expectedPortal) {
      await sb.auth.signOut();
      throw new Error(
        `Access denied: your account belongs to the ${profile.portal_type} portal, not ${expectedPortal}.`
      );
    }
    return { session: data.session, user: data.user, profile };
  },

  async getSession() {
    const sb = requireSupabase();
    const { data, error } = await sb.auth.getSession();
    if (error) throw new Error(error.message);
    return data.session;
  },

  async getProfile(userId: string): Promise<SupabaseProfile | null> {
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error) return null;
    return data as SupabaseProfile;
  },

  async signOut() {
    const sb = requireSupabase();
    const { error } = await sb.auth.signOut();
    if (error) throw new Error(error.message);
  },
};
