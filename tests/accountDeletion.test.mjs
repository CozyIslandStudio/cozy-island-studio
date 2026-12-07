import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/accountDeletion.ts", import.meta.url), "utf8");
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
let sequence = 0;

async function setup(session) {
  globalThis.accountDeletionTest = {
    session,
    env: {
      VITE_ACCOUNT_DELETION_ENABLED: "true",
      VITE_ACCOUNT_DELETION_FUNCTION: "test-deletion",
      VITE_SUPABASE_URL: "https://example.test",
      VITE_SUPABASE_ANON_KEY: "public-key",
    },
  };
  const mock = "export const supabase = { auth: { getSession: async () => ({ data: { session: globalThis.accountDeletionTest.session }, error: null }) } };";
  const mockUrl = `data:text/javascript;base64,${Buffer.from(mock).toString("base64")}#${sequence}`;
  const moduleSource = javascript
    .replace('"./supabase"', JSON.stringify(mockUrl))
    .replaceAll("import.meta.env", "globalThis.accountDeletionTest.env");
  return import(`data:text/javascript;base64,${Buffer.from(moduleSource).toString("base64")}#${sequence++}`);
}

test("deletion targets only the intended session and sends its token", async () => {
  const session = { user: { id: "account-a" }, access_token: "account-a-token" };
  const deletion = await setup(session);
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options };
    globalThis.accountDeletionTest.session = { user: { id: "account-b" }, access_token: "account-b-token" };
    return Response.json({ status: "completed" });
  };
  await deletion.deleteAccount("account-a", "current-password");
  assert.equal(request.url, "https://example.test/functions/v1/test-deletion");
  assert.equal(request.options.headers.Authorization, "Bearer account-a-token");
  assert.deepEqual(JSON.parse(request.options.body), { action: "delete", password: "current-password" });
  await assert.rejects(deletion.deleteAccount("account-a", "current-password"), /session changed/);
});

test("deletion refuses unsuccessful and malformed service responses", async () => {
  const deletion = await setup({ user: { id: "account-a" }, access_token: "token" });
  globalThis.fetch = async () => Response.json({ error: "Password rejected." }, { status: 409 });
  await assert.rejects(deletion.deleteAccount("account-a", "wrong"), /Password rejected/);
  globalThis.fetch = async () => Response.json({ status: "pending" });
  await assert.rejects(deletion.deleteAccount("account-a", "password"), /has not completed/);
  globalThis.fetch = async () => new Response("not JSON");
  await assert.rejects(deletion.getAccountDeletionStatus("account-a"), /invalid response/);
});
