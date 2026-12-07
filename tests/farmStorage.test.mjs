import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

function moduleUrl(source) {
  return `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
}

async function transpile(path) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  return ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

const storageSource = await transpile("../src/Store/studioStorage.ts");
const storageUrl = moduleUrl(storageSource);
const farmSource = (await transpile("../src/Store/farmHandbookStorage.ts"))
  .replace('"./studioStorage"', JSON.stringify(storageUrl));
const farmUrl = moduleUrl(farmSource);
const checklistSource = (await transpile("../src/Store/communityCenterStorage.ts"))
  .replace('"./studioStorage"', JSON.stringify(storageUrl))
  .replace('"./farmHandbookStorage"', JSON.stringify(farmUrl));
const storage = await import(storageUrl);
const farms = await import(farmUrl);
const checklist = await import(moduleUrl(checklistSource));

function setup() {
  const values = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  };
  storage.setStorageAccount(null);
  return values;
}

test("legacy handbook and checklist remain attached to the first farm", () => {
  const values = setup();
  const legacy = { ...farms.emptyFarmHandbook("Old Farm"), recentNotes: "Keep me" };
  values.set(storage.localKeys.farm_handbook, JSON.stringify(legacy));
  values.set(storage.localKeys.community_center, JSON.stringify(["spring-parsnip"]));

  const collection = farms.readFarmHandbooks();
  assert.equal(collection.activeFarmId, farms.legacyFarmId);
  assert.deepEqual(collection.farms[0].handbook, legacy);
  assert.deepEqual(checklist.readCommunityCenterItems(farms.legacyFarmId), ["spring-parsnip"]);

  farms.saveFarmHandbooks({
    ...collection,
    activeFarmId: "farm-b",
    farms: [...collection.farms, { id: "farm-b", handbook: farms.emptyFarmHandbook("New Farm") }],
  });
  checklist.saveCommunityCenterItems("farm-b", ["summer-melon"]);
  assert.deepEqual(checklist.readCommunityCenterItems("farm-b"), ["summer-melon"]);
  assert.deepEqual(checklist.readCommunityCenterItems(farms.legacyFarmId), ["spring-parsnip"]);
  assert.equal(farms.readFarmHandbook().farmName, "New Farm");
  assert.equal(farms.readFarmHandbooks().farms[0].handbook.recentNotes, "Keep me");
});

test("updates target their original farm even after another farm is selected", () => {
  setup();
  const initial = farms.readFarmHandbooks();
  const newFarm = { id: "farm-b", handbook: farms.emptyFarmHandbook("New Farm") };
  farms.saveFarmHandbooks({ ...initial, activeFarmId: newFarm.id, farms: [...initial.farms, newFarm] });
  farms.saveFarmHandbook({ ...initial.farms[0].handbook, farmName: "Original Farm" }, farms.legacyFarmId);
  assert.equal(farms.readFarmHandbook().farmName, "New Farm");
  assert.equal(farms.readFarmHandbooks().farms[0].handbook.farmName, "Original Farm");
});

test("invalid or duplicate farm and checklist records are rejected", () => {
  const values = setup();
  const handbook = farms.emptyFarmHandbook("Farm");
  values.set(storage.localKeys.farm_handbook, JSON.stringify({
    schemaVersion: 2, activeFarmId: "a", farms: [{ id: "a", handbook }, { id: "a", handbook }],
  }));
  assert.throws(() => farms.readFarmHandbooks(), /invalid format/);
  values.set(storage.localKeys.community_center, JSON.stringify({
    schemaVersion: 2, farms: [{ farmId: "a", items: [] }, { farmId: "a", items: [] }],
  }));
  assert.throws(() => checklist.readCommunityCenterItems("a"), /invalid format/);
});
