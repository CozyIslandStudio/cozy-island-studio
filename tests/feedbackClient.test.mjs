import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/supabase.ts", import.meta.url), "utf8");
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText.replaceAll("import.meta.env", "globalThis.feedbackTestEnv");
let sequence = 0;

async function setup(session) {
  const clients = [];
  globalThis.window = { location: { hash: "", href: "https://example.test/studio?return=other#section" } };
  globalThis.feedbackTestEnv = { VITE_SUPABASE_URL: "https://example.test", VITE_SUPABASE_ANON_KEY: "anon" };
  globalThis.feedbackTestHarness = {
    createClient: (_url, _key, options) => {
      if (!options) return { auth: { getSession: async () => ({ data: { session }, error: null }) } };
      clients.push(options);
      return {};
    },
  };
  const mock = "export const createClient = globalThis.feedbackTestHarness.createClient;";
  const mockUrl = `data:text/javascript;base64,${Buffer.from(mock).toString("base64")}#${sequence}`;
  const moduleSource = javascript.replace('"@supabase/supabase-js"', JSON.stringify(mockUrl));
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(moduleSource).toString("base64")}#${sequence++}`;
  return { supabase: await import(moduleUrl), clients };
}

test("guest feedback uses the anonymous client even if an account session exists", async () => {
  const { supabase, clients } = await setup({ user: { id: "account-a" }, access_token: "account-token" });
  supabase.createFeedbackClient(null);
  assert.equal(await clients[0].accessToken(), null);
});

test("email redirects return to the current app without query or fragment", async () => {
  const { supabase } = await setup(null);
  assert.equal(supabase.authRedirectUrl(), "https://example.test/studio");
});

test("account feedback uses only the intended account session", async () => {
  const { supabase, clients } = await setup({ user: { id: "account-a" }, access_token: "account-token" });
  supabase.createFeedbackClient("account-a");
  assert.equal(await clients[0].accessToken(), "account-token");
  supabase.createFeedbackClient("account-b");
  await assert.rejects(clients[1].accessToken(), /account session changed/);
});
