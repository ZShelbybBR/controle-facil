import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Missing Supabase environment variables. Create a .env file with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
  );
}

/**
 * "Continuar conectado" (login):
 * - checked (default): session stays saved on the device, as before
 * - unchecked: session only lasts until the browser/app is closed
 * sessionStorage survives reloads in the same tab but is cleared when it closes,
 * so if the user opted out and it's gone, drop the saved session before the
 * client loads it.
 */
export const REMEMBER_KEY = 'cf-remember-me';
export const SESSION_ALIVE_KEY = 'cf-session-alive';

export function setRememberMe(remember: boolean) {
  try {
    localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
    sessionStorage.setItem(SESSION_ALIVE_KEY, '1');
  } catch {
    // storage unavailable (private mode): ignore
  }
}

function dropSessionIfNotRemembered() {
  try {
    if (localStorage.getItem(REMEMBER_KEY) !== '0') return;
    if (sessionStorage.getItem(SESSION_ALIVE_KEY) === '1') return;
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('sb-') && key.includes('-auth-token')) localStorage.removeItem(key);
    }
    localStorage.removeItem(REMEMBER_KEY);
  } catch {
    // ignore
  }
}

dropSessionIfNotRemembered();

export const supabase = createClient(
  supabaseUrl ?? '',
  supabaseAnonKey ?? ''
);
