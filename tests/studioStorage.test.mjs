import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/Store/studioStorage.ts", import.meta.url), "utf8");
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
}).outputText;
const storage = await import(`data:text/javascript;base64,${Buffer.from(javascript).toString("base64")}`);

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test("guest and account data use separate storage keys", () => {
  globalThis.window = { localStorage: createStorage() };
  storage.setStorageAccount(null);
  storage.writeStudioValue("farm_handbook", '"guest"');
  storage.setStorageAccount("account-a");
  storage.writeStudioValue("farm_handbook", '"account-a"');
  storage.setStorageAccount("account-b");
  storage.writeStudioValue("farm_handbook", '"account-b"');

  const key = storage.localKeys.farm_handbook;
  assert.equal(window.localStorage.getItem(key), '"guest"');
  assert.equal(window.localStorage.getItem(storage.scopedName(key, "account-a")), '"account-a"');
  assert.equal(window.localStorage.getItem(storage.scopedName(key, "account-b")), '"account-b"');
  storage.setStorageAccount(null);
});

test("account writes mark changes before saving and schedule only successful writes", () => {
  const events = [];
  const localStorage = createStorage();
  globalThis.window = {
    localStorage: {
      ...localStorage,
      setItem(key, value) {
        events.push("write");
        localStorage.setItem(key, value);
      },
    },
  };
  const handler = (_key, schedule) => events.push(schedule ? "schedule" : "dirty");
  storage.setStorageAccount("account-a", handler);
  storage.writeStudioValue("community_center", '["item"]');
  assert.deepEqual(events, ["dirty", "write", "schedule"]);
  storage.writeStudioValue("community_center", '["item"]');
  assert.deepEqual(events, ["dirty", "write", "schedule"]);

  window.localStorage.setItem = () => { throw new Error("storage full"); };
  assert.throws(() => storage.writeStudioValue("community_center", "[]"), /storage full/);
  assert.deepEqual(events, ["dirty", "write", "schedule", "dirty"]);
  storage.setStorageAccount(null);
});

test("a stopped account cannot clear another account's active change handler", () => {
  globalThis.window = { localStorage: createStorage() };
  const calls = [];
  const oldHandler = () => calls.push("old");
  const newHandler = () => calls.push("new");
  storage.setStorageAccount("account-a", oldHandler);
  storage.setStorageAccount("account-b", newHandler);
  storage.clearStorageAccount(oldHandler);
  storage.writeStudioValue("island_versions", "[]");
  assert.deepEqual(calls, ["new", "new"]);
  assert.equal(window.localStorage.getItem(storage.scopedName(storage.localKeys.island_versions, "account-b")), "[]");
  storage.clearStorageAccount(newHandler);
});
