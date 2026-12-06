import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { flushSync } from "react-dom";
import App from "../App";
import { authRedirectError, supabase } from "../lib/supabase";
import {
  changePasswordForUser,
  clearPasswordRecovery,
  pendingPasswordRecovery,
} from "../lib/passwordRecovery";
import { readIslandDraft } from "../Store/islandDraftStorage";
import { setStorageAccount } from "../Store/studioStorage";
import type { StudioDocumentKey } from "../Store/studioStorage";
import { documentLabel, StudioSync, studioErrorMessage } from "../Store/studioSync";
import type { SyncStatus } from "../Store/studioSync";
import { createEmptyIslandDesign, useIslandStore } from "../Store/useIslandStore";
import "./AccountShell.css";

type Mode = "loading" | "guest" | "account" | "blocked" | "recovery";

function restoreDraft() {
  const draft = readIslandDraft();
  useIslandStore.getState().replaceDesign(draft?.design ?? createEmptyIslandDesign());
}

export default function AccountShell() {
  const [mode, setMode] = useState<Mode>("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState<"login" | "signup" | "forgot">("login");
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>({
    pending: [], conflicts: [], errors: [], syncing: false,
  });
  const [workspaceKey, setWorkspaceKey] = useState(0);
  const [feedbackAccountId, setFeedbackAccountId] = useState<string | null>(null);
  const engine = useRef<StudioSync | null>(null);
  const accountId = useRef<string | null>(null);
  const recoveryId = useRef<string | null>(null);
  const recoveryStop = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(false);

  const enterRecovery = useCallback((id: string, accountEmail: string) => {
    if (!mounted.current) return;
    recoveryId.current = id;
    const previous = engine.current;
    engine.current = null;
    accountId.current = null;
    flushSync(() => setMode("recovery"));
    if (previous) recoveryStop.current = previous.stop();
    setEmail(accountEmail);
    setPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowForm(false);
    setShowPasswordChange(false);
    setNotice(pendingPasswordRecovery().storageError);
  }, []);

  const activateGuest = useCallback(async () => {
    const previous = engine.current;
    engine.current = null;
    accountId.current = null;
    if (previous) await previous.stop();
    setStorageAccount(null);
    try {
      restoreDraft();
      if (mounted.current) {
        setFeedbackAccountId(null);
        setWorkspaceKey((key) => key + 1);
        setMode("guest");
      }
    } catch (error) {
      if (mounted.current) {
        setNotice(`Guest data could not be opened: ${studioErrorMessage(error)}`);
        flushSync(() => setMode("blocked"));
      }
    }
  }, []);

  const activateAccount = useCallback(async (id: string, accountEmail: string) => {
    const sync = new StudioSync(id, (next) => {
      queueMicrotask(() => {
        if (mounted.current && engine.current === sync) setStatus(next);
      });
    });
    engine.current = sync;
    accountId.current = id;
    try {
      await sync.start();
      if (!mounted.current || engine.current !== sync) {
        await sync.stop();
        return;
      }
      restoreDraft();
      setEmail(accountEmail);
      setPassword("");
      setShowForm(false);
      setNotice(null);
      setFeedbackAccountId(id);
      setWorkspaceKey((key) => key + 1);
      setMode("account");
    } catch (error) {
      const wasCurrent = engine.current === sync;
      if (wasCurrent) {
        engine.current = null;
        accountId.current = null;
      }
      await sync.stop();
      if (mounted.current && wasCurrent) {
        setNotice(`Account data could not be opened: ${studioErrorMessage(error)}`);
        setMode("blocked");
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const timer = window.setTimeout(() => {
      void (async () => {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted.current) return;
        if (error) {
          setNotice(`Session could not be restored: ${studioErrorMessage(error)}`);
          setMode("blocked");
        } else if (data.session) {
          const recovery = pendingPasswordRecovery();
          if (recovery.userId === data.session.user.id) {
            enterRecovery(data.session.user.id, data.session.user.email ?? "");
          } else {
            const clearError = recovery.userId ? clearPasswordRecovery() : null;
            await activateAccount(data.session.user.id, data.session.user.email ?? "");
            if (mounted.current && engine.current && (clearError || authRedirectError)) {
              setNotice([clearError, authRedirectError && `The sign-in or password reset link could not be used: ${authRedirectError}. Request a new link.`].filter(Boolean).join(" "));
            }
          }
        } else {
          const clearError = pendingPasswordRecovery().userId ? clearPasswordRecovery() : null;
          await activateGuest();
          if (mounted.current && (clearError || authRedirectError)) {
            setNotice([clearError, authRedirectError && `The sign-in or password reset link could not be used: ${authRedirectError}. Request a new link.`].filter(Boolean).join(" "));
          }
        }
      })();
    }, 0);
    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        window.setTimeout(() => {
          if (mounted.current) enterRecovery(session.user.id, session.user.email ?? "");
        }, 0);
        return;
      }
      if (recoveryId.current && session?.user.id !== recoveryId.current) {
        window.setTimeout(() => {
          if (!mounted.current || !recoveryId.current || session?.user.id === recoveryId.current) return;
          recoveryId.current = null;
          const clearError = clearPasswordRecovery();
          setNotice(`The password recovery session ended. Request a new reset link.${clearError ? ` ${clearError}` : ""}`);
          setMode("blocked");
        }, 0);
        return;
      }
      if (accountId.current && session?.user.id !== accountId.current) {
        window.setTimeout(() => {
          if (!mounted.current || !accountId.current || session?.user.id === accountId.current) return;
          flushSync(() => setMode("blocked"));
          setNotice("The account session changed in another tab. Reopen the account or continue as a guest.");
          const previous = engine.current;
          engine.current = null;
          accountId.current = null;
          if (previous) void previous.stop();
        }, 0);
      }
    });
    return () => {
      mounted.current = false;
      window.clearTimeout(timer);
      subscription.subscription.unsubscribe();
      const previous = engine.current;
      engine.current = null;
      accountId.current = null;
      if (previous) void previous.stop();
    };
  }, [activateAccount, activateGuest, enterRecovery]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (formMode === "forgot") {
        const redirect = new URL(window.location.href);
        redirect.search = "";
        redirect.hash = "";
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: redirect.toString(),
        });
        if (error) throw error;
        setNotice("If an account exists for that email, a password reset link has been sent.");
        setFormMode("login");
        return;
      }
      const result = formMode === "signup"
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      setPassword("");
      if (!result.data.session) {
        setNotice("Check your email for a confirmation link, then sign in.");
        setFormMode("login");
        return;
      }
      flushSync(() => setMode("loading"));
      await activateAccount(result.data.session.user.id, result.data.session.user.email ?? "");
    } catch (error) {
      const action = formMode === "signup" ? "create the account" : formMode === "forgot" ? "send the reset link" : "sign in";
      setNotice(`Could not ${action}: ${studioErrorMessage(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const submitPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword !== confirmPassword) {
      setNotice("The new passwords do not match.");
      return;
    }
    const isRecovery = mode === "recovery";
    const userId = isRecovery ? recoveryId.current : accountId.current;
    if (!userId) {
      setNotice("Your account session is unavailable. Sign in or request another reset link.");
      return;
    }
    setBusy(true);
    setNotice(null);
    let updated = false;
    try {
      await changePasswordForUser(userId, newPassword);
      updated = true;
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordChange(false);
      if (!isRecovery) {
        setNotice(accountId.current === userId && engine.current
          ? "Password updated."
          : "Password updated for the original account. The account session changed; reopen the account.");
        return;
      }

      recoveryId.current = null;
      const clearError = clearPasswordRecovery();
      setMode("loading");
      await recoveryStop.current;
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session || data.session.user.id !== userId) {
        throw new Error("The account session changed. Sign in again.");
      }
      await activateAccount(userId, data.session.user.email ?? "");
      if (engine.current && accountId.current === userId) {
        setNotice(clearError ? `Password updated. ${clearError}` : "Password updated.");
      }
    } catch (error) {
      setNotice(`${updated ? "Password updated, but the account could not be opened" : "Could not change password"}: ${studioErrorMessage(error)}`);
      if (updated && isRecovery) setMode("blocked");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    if (
      status.pending.length > 0 &&
      !window.confirm("Some changes have not synced. They will remain on this device for this account, but will not appear on another device until synced. Sign out anyway?")
    ) return;
    setBusy(true);
    flushSync(() => setMode("loading"));
    const previous = engine.current;
    engine.current = null;
    accountId.current = null;
    try {
      if (previous) await previous.stop();
      await recoveryStop.current;
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || data.session) throw error;
        recoveryId.current = null;
        const clearError = clearPasswordRecovery();
        setNotice(`Signed out on this device, but the server could not revoke the session: ${studioErrorMessage(error)}${clearError ? ` ${clearError}` : ""}`);
        setNewPassword("");
        setConfirmPassword("");
        setShowPasswordChange(false);
        await activateGuest();
        return;
      }
      recoveryId.current = null;
      const clearError = clearPasswordRecovery();
      setNotice(clearError);
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordChange(false);
      await activateGuest();
    } catch (error) {
      setNotice(`Could not sign out: ${studioErrorMessage(error)}`);
      setMode("blocked");
    } finally {
      setBusy(false);
    }
  };

  const resolveConflict = async (key: StudioDocumentKey, useDevice: boolean) => {
    const sync = engine.current;
    if (!sync) return;
    const warning = useDevice
      ? `Replace the account's latest ${documentLabel(key)} with this device's version?`
      : `Replace this device's unsynced ${documentLabel(key)} with the account's latest version?`;
    if (!window.confirm(`${warning} This cannot be undone.`)) return;
    flushSync(() => setMode("loading"));
    try {
      await sync.resolveConflict(key, useDevice);
      restoreDraft();
      setWorkspaceKey((value) => value + 1);
      setMode("account");
    } catch (error) {
      setNotice(`Conflict could not be resolved: ${studioErrorMessage(error)}`);
      engine.current = null;
      accountId.current = null;
      await sync.stop();
      setMode("blocked");
    }
  };

  const retryAccount = async () => {
    setMode("loading");
    await recoveryStop.current;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) {
      setNotice(error ? `Session could not be restored: ${studioErrorMessage(error)}` : "Please sign in again.");
      await activateGuest();
      setShowForm(true);
      return;
    }
    if (pendingPasswordRecovery().userId === data.session.user.id) {
      enterRecovery(data.session.user.id, data.session.user.email ?? "");
      return;
    }
    await activateAccount(data.session.user.id, data.session.user.email ?? "");
  };

  const refreshAccount = async () => {
    if (!window.confirm("Reload the latest account data? Your current page and any unfinished forms will close.")) return;
    const previous = engine.current;
    const previousId = accountId.current;
    engine.current = null;
    accountId.current = null;
    flushSync(() => setMode("loading"));
    try {
      if (previous) await previous.stop();
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session) throw new Error("Please sign in again.");
      if (data.session.user.id !== previousId) throw new Error("The signed-in account changed. Reopen the account.");
      await activateAccount(data.session.user.id, data.session.user.email ?? "");
    } catch (error) {
      setNotice(`Account data could not be refreshed: ${studioErrorMessage(error)}`);
      setMode("blocked");
    }
  };

  return (
    <>
      <section className="account-bar" aria-label="Account and sync">
        <div className="account-summary">
          <strong>{mode === "account" ? `Signed in: ${email}` : mode === "recovery" ? "Password recovery" : "Guest mode"}</strong>
          <span role="status">
            {mode === "loading" ? "Opening your studio..." :
              mode === "blocked" ? "Account storage needs attention" :
              mode === "recovery" ? "Choose a new password" :
              mode === "guest" ? "Data stays on this device" :
              status.conflicts.length ? "Sync conflict needs attention" :
              status.errors.length ? "Some changes have not synced" :
              status.pending.length || status.syncing ? "Syncing changes..." :
              "All local changes synced"}
          </span>
        </div>
        <div className="account-actions">
          {mode === "guest" && (
            <button type="button" onClick={() => { setShowForm((open) => !open); setNotice(null); }}>
              {showForm ? "Close" : "Sign in or create account"}
            </button>
          )}
          {mode === "account" && (
            <>
              {(status.errors.length > 0 || status.pending.length > 0) && (
                <button type="button" onClick={() => engine.current?.retry()}>Retry sync</button>
              )}
              <button type="button" disabled={busy} onClick={() => void refreshAccount()}>Refresh from account</button>
              <button type="button" disabled={busy} onClick={() => { setShowPasswordChange((open) => !open); setNewPassword(""); setConfirmPassword(""); setNotice(null); }}>
                {showPasswordChange ? "Close password form" : "Change password"}
              </button>
              <button type="button" disabled={busy} onClick={() => void signOut()}>Sign out</button>
            </>
          )}
          {mode === "blocked" && (
            <>
              <button type="button" onClick={() => void retryAccount()}>Retry account</button>
              <button type="button" onClick={() => void activateGuest()}>Continue as guest</button>
              <button type="button" disabled={busy} onClick={() => void signOut()}>Sign out</button>
            </>
          )}
          {mode === "recovery" && (
            <button type="button" disabled={busy} onClick={() => void signOut()}>Cancel and sign out</button>
          )}
        </div>
      </section>
      {showForm && mode === "guest" && (
        <form className="account-form" onSubmit={(event) => void submit(event)}>
          <h2>{formMode === "login" ? "Sign in" : formMode === "signup" ? "Create an account" : "Reset your password"}</h2>
          <p>{formMode === "forgot" ? "Enter your account email and we will send a password reset link." : "Keep using the studio as a guest, or sign in to sync your data across devices."}</p>
          <label>Email <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {formMode !== "forgot" && <label>Password <input type="password" autoComplete={formMode === "login" ? "current-password" : "new-password"} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
          <div className="account-actions">
            <button type="submit" disabled={busy}>{formMode === "login" ? "Sign in" : formMode === "signup" ? "Create account" : "Send reset link"}</button>
            <button type="button" disabled={busy} onClick={() => { setFormMode(formMode === "login" ? "signup" : "login"); setPassword(""); setNotice(null); }}>
              {formMode === "login" ? "Create an account" : "Already have an account?"}
            </button>
            {formMode === "login" && <button type="button" disabled={busy} onClick={() => { setFormMode("forgot"); setPassword(""); setNotice(null); }}>Forgot password?</button>}
          </div>
        </form>
      )}
      {(mode === "recovery" || (mode === "account" && showPasswordChange)) && (
        <form className="account-form" onSubmit={(event) => void submitPassword(event)}>
          <h2>{mode === "recovery" ? "Set a new password" : "Change password"}</h2>
          <p>{mode === "recovery" ? "Choose a new password for your account." : "Enter and confirm your new password."}</p>
          <label>New password <input type="password" autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <label>Confirm new password <input type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
          <div className="account-actions">
            <button type="submit" disabled={busy}>Update password</button>
          </div>
        </form>
      )}
      {notice && <p className="account-notice" role="alert">{notice}</p>}
      {mode === "account" && (
        <details className="account-storage-info">
          <summary>About account storage</summary>
          <p>Account data remains in this browser after sign-out. Removed or replaced images may remain in private cloud storage. Account deletion is not available in the app.</p>
        </details>
      )}
      {mode === "account" && status.errors.map((error) => <p className="account-notice" role="alert" key={error}>{error}</p>)}
      {mode === "account" && status.conflicts.map((key) => (
        <div className="account-conflict" role="alert" key={key}>
          <span>{documentLabel(key)} changed on another device. Choose which version to keep:</span>
          <button type="button" onClick={() => void resolveConflict(key, true)}>Keep this device</button>
          <button type="button" onClick={() => void resolveConflict(key, false)}>Use account version</button>
        </div>
      ))}
      {(mode === "guest" || mode === "account") && <App key={workspaceKey} feedbackUserId={feedbackAccountId} />}
    </>
  );
}
