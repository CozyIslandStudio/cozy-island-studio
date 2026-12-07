import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL;

const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY;

const redirectParameters = new URLSearchParams(window.location.hash.slice(1));
export const authRedirectError =
  redirectParameters.get("error_description") ??
  redirectParameters.get("error_code") ??
  redirectParameters.get("error");
export const isSignupConfirmation =
  redirectParameters.get("type") === "signup" && redirectParameters.has("access_token");

export function authRedirectUrl() {
  const redirect = new URL(window.location.href);
  redirect.search = "";
  redirect.hash = "";
  return redirect.toString();
}

export const supabase =
  createClient(
    supabaseUrl,
    supabaseAnonKey
  );

export function createFeedbackClient(userId: string | null) {
  return createClient(supabaseUrl, supabaseAnonKey, {
    accessToken: async () => {
      if (userId === null) return null;
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session || data.session.user.id !== userId) {
        throw new Error("Your account session changed. Sign in again before sending feedback.");
      }
      return data.session.access_token;
    },
  });
}

export function createPasswordClient() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
      storageKey: `cozy-password-change-${crypto.randomUUID()}`,
    },
  });
}
