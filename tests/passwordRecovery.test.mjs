import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/passwordRecovery.ts", import.meta.url), "utf8");
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
let sequence = 0;

async function setup({ currentId = "account-a", verifiedId = "account-a", updateError = null } = {}) {
  const values = new Map();
  const calls = [];
  let callback;
  const session = currentId && { user: { id: currentId }, access_token: "access-a", refresh_token: "refresh-a" };
  globalThis.window = {
    sessionStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  };
  globalThis.passwordRecoveryTest = {
    supabase: {
      auth: {
        onAuthStateChange: (listener) => { callback = listener; },
        getSession: async () => ({ data: { session }, error: null }),
      },
    },
    createPasswordClient: () => ({
      auth: {
        setSession: async (tokens) => {
          calls.push(["setSession", tokens]);
          return { data: { session: verifiedId && { user: { id: verifiedId } } }, error: null };
        },
        updateUser: async (attributes, options) => {
          calls.push(options ? ["updateUser", attributes, options] : ["updateUser", attributes]);
          return { data: { user: { id: verifiedId, email: "old@example.test" } }, error: updateError };
        },
      },
    }),
  };
  const mock = "export const supabase = globalThis.passwordRecoveryTest.supabase; export const createPasswordClient = globalThis.passwordRecoveryTest.createPasswordClient;";
  const mockUrl = `data:text/javascript;base64,${Buffer.from(mock).toString("base64")}#${sequence}`;
  const moduleSource = javascript.replace('"./supabase"', JSON.stringify(mockUrl));
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(moduleSource).toString("base64")}#${sequence++}`;
  const recovery = await import(moduleUrl);
  return { recovery, calls, values, callback };
}

test("recovery state is recorded for the recovering user and cleared", async () => {
  const { recovery, values, callback } = await setup();
  callback("PASSWORD_RECOVERY", { user: { id: "account-a" } });
  assert.equal(recovery.pendingPasswordRecovery().userId, "account-a");
  assert.equal(values.get("cozy-island-studio.password-recovery.v1"), "account-a");
  assert.equal(recovery.clearPasswordRecovery(), null);
  assert.equal(values.size, 0);
});

test("email updates use the verified account and send the confirmation redirect", async () => {
  const success = await setup();
  await success.recovery.changeEmailForUser("account-a", "new@example.test", "https://example.test/");
  assert.deepEqual(success.calls[1], [
    "updateUser",
    { email: "new@example.test" },
    { emailRedirectTo: "https://example.test/" },
  ]);
  const switched = await setup({ currentId: "account-b" });
  await assert.rejects(switched.recovery.changeEmailForUser("account-a", "new@example.test", "https://example.test/"), /session changed/);
  assert.deepEqual(switched.calls, []);
  const rejected = await setup({ updateError: new Error("email rejected") });
  await assert.rejects(rejected.recovery.changeEmailForUser("account-a", "new@example.test", "https://example.test/"), /email rejected/);
});

test("recovery reports when its state cannot be saved or cleared", async () => {
  const { recovery, callback } = await setup();
  window.sessionStorage.setItem = () => { throw new Error("storage unavailable"); };
  callback("PASSWORD_RECOVERY", { user: { id: "account-a" } });
  assert.match(recovery.pendingPasswordRecovery().storageError, /cannot be retained/);
  window.sessionStorage.removeItem = () => { throw new Error("storage unavailable"); };
  assert.match(recovery.clearPasswordRecovery(), /could not be cleared/);
});

test("password changes require the expected current and server-verified user", async () => {
  const switched = await setup({ currentId: "account-b" });
  await assert.rejects(switched.recovery.changePasswordForUser("account-a", "new-password"), /session changed/);
  assert.deepEqual(switched.calls, []);

  const unverified = await setup({ verifiedId: "account-b" });
  await assert.rejects(unverified.recovery.changePasswordForUser("account-a", "new-password"), /could not be verified/);
  assert.equal(unverified.calls.length, 1);

  const expired = await setup({ currentId: null });
  await assert.rejects(expired.recovery.changePasswordForUser("account-a", "new-password"), /session changed/);
  assert.deepEqual(expired.calls, []);
});

test("password changes use the verified session and surface server errors", async () => {
  const success = await setup();
  await success.recovery.changePasswordForUser("account-a", "new-password");
  assert.deepEqual(success.calls, [
    ["setSession", { access_token: "access-a", refresh_token: "refresh-a" }],
    ["updateUser", { password: "new-password" }],
  ]);
  const failure = await setup({ updateError: new Error("password rejected") });
  await assert.rejects(failure.recovery.changePasswordForUser("account-a", "new-password"), /password rejected/);
});
