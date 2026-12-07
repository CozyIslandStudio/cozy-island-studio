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
    removeItem: (key) => values.delete(key),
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

test("account cache cleanup preserves guest and other account data", async () => {
  const localStorage = createStorage();
  const deletedDatabases = [];
  globalThis.window = {
    localStorage,
    indexedDB: {
      deleteDatabase(name) {
        deletedDatabases.push(name);
        const request = {};
        queueMicrotask(() => request.onsuccess());
        return request;
      },
    },
  };
  const base = storage.localKeys.farm_handbook;
  for (const account of [null, "account-a", "account-b"]) {
    localStorage.setItem(storage.scopedName(base, account), "saved");
    localStorage.setItem(storage.scopedName("cozy-island-studio.sync-state.farm_handbook", account), "state");
  }
  await storage.clearAccountLocalData("account-a", () => assert.fail("unexpected blocked database"));
  assert.equal(localStorage.getItem(storage.scopedName(base, "account-a")), null);
  assert.equal(localStorage.getItem(storage.scopedName("cozy-island-studio.sync-state.farm_handbook", "account-a")), null);
  assert.equal(localStorage.getItem(base), "saved");
  assert.equal(localStorage.getItem(storage.scopedName(base, "account-b")), "saved");
  assert.equal(localStorage.getItem("cozy-island-studio.sync-state.farm_handbook"), "state");
  assert.deepEqual(deletedDatabases.sort(), Object.values(storage.imageStores)
    .map(({ database }) => storage.scopedName(database, "account-a")).sort());
});

test("account cache cleanup waits for blocked image databases to close", async () => {
  let blocked = 0;
  let firstRequest;
  let completed = false;
  globalThis.window = {
    localStorage: createStorage(),
    indexedDB: {
      deleteDatabase() {
        const request = {};
        if (!firstRequest) {
          firstRequest = request;
          queueMicrotask(() => request.onblocked());
        } else {
          queueMicrotask(() => request.onsuccess());
        }
        return request;
      },
    },
  };
  const cleanup = storage.clearAccountLocalData("account-a", () => { blocked += 1; })
    .then(() => { completed = true; });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(blocked, 1);
  assert.equal(completed, false);
  firstRequest.onsuccess();
  await cleanup;
  assert.equal(completed, true);
});
