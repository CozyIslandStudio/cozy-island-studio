import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { flushSync } from "react-dom";
import App from "../App";
import { accountDeletionEnabled, deleteAccount, getAccountDeletionStatus } from "../lib/accountDeletion";
import { authRedirectError, authRedirectUrl, isSignupConfirmation, supabase } from "../lib/supabase";
import {
  changeEmailForUser,
  changePasswordForUser,
  clearPasswordRecovery,
  pendingPasswordRecovery,
} from "../lib/passwordRecovery";
import { readIslandDraft } from "../Store/islandDraftStorage";
import { clearAccountLocalData, setStorageAccount } from "../Store/studioStorage";
import type { StudioDocumentKey } from "../Store/studioStorage";
import { documentLabel, StudioSync, studioErrorMessage } from "../Store/studioSync";
import type { SyncStatus } from "../Store/studioSync";
import { createEmptyIslandDesign, useIslandStore } from "../Store/useIslandStore";
import "./AccountShell.css";

type Mode = "loading" | "guest" | "account" | "blocked" | "recovery" | "deleting";

function restoreDraft() {
  const draft = readIslandDraft();
  useIslandStore.getState().replaceDesign(draft?.design ?? createEmptyIslandDesign());
}

export default function AccountShell() {
  const [mode, setMode] = useState<Mode>("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formMode, setFormMode] = useState<"login" | "signup" | "forgot" | "resend">("login");
  const [showSettings, setShowSettings] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [showDelete, setShowDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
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
  const deletionId = useRef<string | null>(null);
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
    deletionId.current = null;
    if (previous) await previous.stop();
    setStorageAccount(null);
    try {
      restoreDraft();
      if (mounted.current) {
        setFeedbackAccountId(null);
        setShowDelete(false);
        setDeletePassword("");
        setDeleteConfirmation("");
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
    if (accountDeletionEnabled) {
      try {
        const deletionStatus = await getAccountDeletionStatus(id);
        if (!mounted.current) return;
        if (deletionStatus !== "none") {
          deletionId.current = id;
          setEmail(accountEmail);
          setNotice(deletionStatus === "completed"
            ? "Your account was deleted. Finish removing its data from this device."
            : "Account deletion was started but has not finished. Retry deletion or continue as a guest.");
          setMode("deleting");
          return;
        }
      } catch (error) {
        if (mounted.current) {
          setNotice(`Account deletion status could not be checked: ${studioErrorMessage(error)}`);
          setMode("blocked");
        }
        return;
      }
    }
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
            if (mounted.current && engine.current && (clearError || authRedirectError || isSignupConfirmation)) {
              setNotice([clearError, authRedirectError && `The confirmation or password reset link could not be used: ${authRedirectError}. Request a new link.`, !authRedirectError && isSignupConfirmation && "Your email has been confirmed."].filter(Boolean).join(" "));
            }
          }
        } else {
          const clearError = pendingPasswordRecovery().userId ? clearPasswordRecovery() : null;
          await activateGuest();
          if (mounted.current && (clearError || authRedirectError)) {
            setNotice([clearError, authRedirectError && `The confirmation or password reset link could not be used: ${authRedirectError}. Request a new link.`].filter(Boolean).join(" "));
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
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: authRedirectUrl(),
        });
        if (error) throw error;
        setNotice("If an account exists for that email, a password reset link has been sent.");
        setFormMode("login");
        return;
      }
      if (formMode === "resend") {
        const { error } = await supabase.auth.resend({
          type: "signup",
          email: email.trim(),
          options: { emailRedirectTo: authRedirectUrl() },
        });
        if (error) throw error;
        setNotice("If your account needs confirmation, a new confirmation email has been sent.");
        setFormMode("login");
        return;
      }
      const result = formMode === "signup"
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: authRedirectUrl() } })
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
      const action = formMode === "signup" ? "create the account" : formMode === "forgot" ? "send the reset link" : formMode === "resend" ? "send the confirmation email" : "sign in";
      setNotice(`Could not ${action}: ${studioErrorMessage(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const submitEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const userId = accountId.current;
    if (!userId) {
      setNotice("Your account session is unavailable. Sign in again.");
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const user = await changeEmailForUser(userId, newEmail.trim(), authRedirectUrl());
      if (accountId.current !== userId || !engine.current) {
        setNotice("The email update was requested for the original account, but the account session changed.");
        return;
      }
      if (user?.email && user.email.toLowerCase() === newEmail.trim().toLowerCase()) {
        setEmail(user.email);
        setNotice("Email address updated.");
      } else {
        setNotice("Email change requested. Check your current and new email addresses for confirmation links.");
      }
      setNewEmail("");
    } catch (error) {
      setNotice(`Could not update email: ${studioErrorMessage(error)}`);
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
      setShowSettings(false);
      setNewEmail("");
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
        deletionId.current = null;
        const clearError = clearPasswordRecovery();
        setNotice(`Signed out on this device, but the server could not revoke the session: ${studioErrorMessage(error)}${clearError ? ` ${clearError}` : ""}`);
        setNewPassword("");
        setConfirmPassword("");
        setShowPasswordChange(false);
        setShowSettings(false);
        setNewEmail("");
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

  const submitDeletion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const userId = deletionId.current ?? accountId.current;
    if (!userId || deleteConfirmation !== "DELETE") {
      setNotice("Enter DELETE to confirm account deletion.");
      return;
    }
    deletionId.current = userId;
    setBusy(true);
    setNotice(null);
    flushSync(() => setMode("deleting"));
    const previous = engine.current;
    engine.current = null;
    accountId.current = null;
    try {
      if (previous) await previous.stop();
      if (!navigator.locks) throw new Error("This browser cannot safely lock account storage.");
      await navigator.locks.request(`cozy-island-studio.account.${userId}`, { ifAvailable: true }, async (lock) => {
        if (!lock) throw new Error("Close other tabs using this account before retrying.");
        await deleteAccount(userId, deletePassword);
        await clearAccountLocalData(userId, () => {
          setNotice("Account deleted. Close other tabs using this account so its images can be removed from this device.");
        });
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (data.session && data.session.user.id !== userId) {
          throw new Error("The deleted account was removed from this device, but the signed-in account changed. Reopen the current account.");
        }
        if (data.session) {
          const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
          if (signOutError) {
            const { data: afterSignOut, error: sessionError } = await supabase.auth.getSession();
            if (sessionError || afterSignOut.session) throw signOutError;
          }
        }
        deletionId.current = null;
        setDeletePassword("");
        setDeleteConfirmation("");
        setShowDelete(false);
        setShowSettings(false);
        setNotice("Your account and its synced data were deleted. Retained feedback and screenshots are no longer linked to your account.");
        await activateGuest();
      });
    } catch (error) {
      setDeletePassword("");
      setNotice(`Account deletion could not be confirmed or finished: ${studioErrorMessage(error)} Retry or contact support.`);
      setMode("deleting");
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
    const farmWarning = key === "farm_handbook" || key === "community_center" || key === "farm_scrapbook"
      ? " Farm handbooks, checklists, and scrapbooks are linked. Choose consistent versions for any related conflicts so each farm's data remains accessible."
      : "";
    if (!window.confirm(`${warning} This cannot be undone.${farmWarning}`)) return;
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
          <strong>{mode === "account" ? `Signed in: ${email}` : mode === "recovery" ? "Password recovery" : mode === "deleting" ? "Account deletion" : "Guest mode"}</strong>
          <span role="status">
            {mode === "loading" ? "Opening your studio..." :
              mode === "blocked" ? "Account storage needs attention" :
              mode === "recovery" ? "Choose a new password" :
              mode === "deleting" ? "Account deletion needs attention" :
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
              <button type="button" disabled={busy} onClick={() => { setShowSettings((open) => !open); setNewEmail(""); setNotice(null); }}>
                {showSettings ? "Close account settings" : "Account settings"}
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
          {mode === "deleting" && (
            <button type="button" disabled={busy} onClick={() => void signOut()}>Sign out and continue as guest</button>
          )}
        </div>
      </section>
      {showForm && mode === "guest" && (
        <form className="account-form" onSubmit={(event) => void submit(event)}>
          <h2>{formMode === "login" ? "Sign in" : formMode === "signup" ? "Create an account" : formMode === "forgot" ? "Reset your password" : "Resend confirmation email"}</h2>
          <p>{formMode === "forgot" ? "Enter your account email and we will send a password reset link." : formMode === "resend" ? "Enter your account email to request a new confirmation link." : "Keep using the studio as a guest, or sign in to sync your data across devices."}</p>
          <label>Email <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          {(formMode === "login" || formMode === "signup") && <label>Password <input type="password" autoComplete={formMode === "login" ? "current-password" : "new-password"} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>}
          <div className="account-actions">
            <button type="submit" disabled={busy}>{formMode === "login" ? "Sign in" : formMode === "signup" ? "Create account" : formMode === "forgot" ? "Send reset link" : "Send confirmation email"}</button>
            <button type="button" disabled={busy} onClick={() => { setFormMode(formMode === "login" ? "signup" : "login"); setPassword(""); setNotice(null); }}>
              {formMode === "login" ? "Create an account" : "Already have an account?"}
            </button>
            {formMode === "login" && <button type="button" disabled={busy} onClick={() => { setFormMode("forgot"); setPassword(""); setNotice(null); }}>Forgot password?</button>}
            {formMode === "login" && <button type="button" disabled={busy} onClick={() => { setFormMode("resend"); setPassword(""); setNotice(null); }}>Resend confirmation email</button>}
          </div>
        </form>
      )}
      {mode === "account" && showSettings && (
        <section className="account-form">
          <h2>Account settings</h2>
          <form onSubmit={(event) => void submitEmail(event)}>
            <p>Update your account email. Confirmation links may be sent to both addresses.</p>
            <label>New email <input type="email" autoComplete="email" required value={newEmail} onChange={(event) => setNewEmail(event.target.value)} /></label>
            <div className="account-actions"><button type="submit" disabled={busy}>Update email</button></div>
          </form>
          {accountDeletionEnabled && (
            <button type="button" disabled={busy} onClick={() => { setShowDelete((open) => !open); setDeletePassword(""); setDeleteConfirmation(""); setNotice(null); }}>
              {showDelete ? "Close deletion form" : "Delete My Account"}
            </button>
          )}
        </section>
      )}
      {accountDeletionEnabled && ((mode === "account" && showSettings && showDelete) || mode === "deleting") && (
        <form className="account-form" onSubmit={(event) => void submitDeletion(event)}>
          <h2>Delete My Account</h2>
          <p>This permanently deletes your account and synced studio data. Feedback and its public screenshots are retained without your account link. Guest data on this device is not removed; cached data on other devices cannot be removed remotely.</p>
          <label>Current password <input type="password" autoComplete="current-password" required value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} /></label>
          <label>Type DELETE to confirm <input required value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} /></label>
          <div className="account-actions"><button type="submit" disabled={busy}>{busy ? "Deleting account..." : "Permanently delete account"}</button></div>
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
          <p>Account data remains in this browser after sign-out. Removed or replaced images may remain in private cloud storage.{!accountDeletionEnabled && " Account deletion is not available in the app."}</p>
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
