import { isSupabaseConfigured, supabase } from './supabase';

const ADMIN_SESSION_KEY = 'campusnav_admin_session_v1';

export interface AdminSession {
  authenticated: boolean;
  emailOrUser: string;
  mode: 'supabase' | 'local';
  signedInAt: string;
}

function getLocalAdminCredentials(): { username: string; password: string } {
  const username = (import.meta.env.VITE_ADMIN_USERNAME ?? 'admin').trim();
  const password = (import.meta.env.VITE_ADMIN_PASSWORD ?? 'campusnav2026').trim();
  return { username, password };
}

export function getSavedAdminSession(): AdminSession | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminSession;
    return parsed?.authenticated ? parsed : null;
  } catch {
    return null;
  }
}

export async function signInAdmin(
  identifier: string,
  password: string
): Promise<{ session: AdminSession | null; error: string | null }> {
  const cleanId = identifier.trim();
  if (!cleanId || !password) {
    return { session: null, error: 'Enter both username/email and password.' };
  }

  if (isSupabaseConfigured() && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanId,
      password,
    });
    if (error || !data.user) {
      return {
        session: null,
        error: error?.message || 'Invalid Supabase administrator credentials.',
      };
    }

    const session: AdminSession = {
      authenticated: true,
      emailOrUser: data.user.email ?? cleanId,
      mode: 'supabase',
      signedInAt: new Date().toISOString(),
    };
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage failures
    }
    return { session, error: null };
  }

  const expected = getLocalAdminCredentials();
  if (cleanId === expected.username && password === expected.password) {
    const session: AdminSession = {
      authenticated: true,
      emailOrUser: cleanId,
      mode: 'local',
      signedInAt: new Date().toISOString(),
    };
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage failures
    }
    return { session, error: null };
  }

  return {
    session: null,
    error: 'Invalid admin username or password. Check .env (VITE_ADMIN_USERNAME / VITE_ADMIN_PASSWORD).',
  };
}

export async function signOutAdmin(): Promise<void> {
  if (isSupabaseConfigured() && supabase) {
    await supabase.auth.signOut();
  }
  try {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore
  }
}
