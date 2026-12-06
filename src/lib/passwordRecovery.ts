import { createPasswordClient, supabase } from "./supabase";

const recoveryKey = "cozy-island-studio.password-recovery.v1";
let recoveryUserId: string | null = null;
let storageError: string | null = null;

try {
  recoveryUserId = window.sessionStorage.getItem(recoveryKey);
} catch {
  storageError = "Password recovery cannot be retained if this tab is reloaded.";
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event !== "PASSWORD_RECOVERY" || !session) return;
  recoveryUserId = session.user.id;
  try {
    window.sessionStorage.setItem(recoveryKey, recoveryUserId);
    storageError = null;
  } catch {
    storageError = "Password recovery cannot be retained if this tab is reloaded.";
  }
});

export function pendingPasswordRecovery() {
  return { userId: recoveryUserId, storageError };
}

export function clearPasswordRecovery(): string | null {
  recoveryUserId = null;
  try {
    window.sessionStorage.removeItem(recoveryKey);
    storageError = null;
  } catch {
    storageError = "The password recovery state could not be cleared from this tab.";
  }
  return storageError;
}

export async function changePasswordForUser(userId: string, password: string) {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session || data.session.user.id !== userId) {
    throw new Error("The account session changed. Sign in again before changing your password.");
  }

  const client = createPasswordClient();
  const { data: scoped, error: sessionError } = await client.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });
  if (sessionError) throw sessionError;
  if (!scoped.session || scoped.session.user.id !== userId) {
    throw new Error("The account session could not be verified.");
  }
  const { error: updateError } = await client.auth.updateUser({ password });
  if (updateError) throw updateError;
}
