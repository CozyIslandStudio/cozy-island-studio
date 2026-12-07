import { scopedName, writeStudioValue } from "./studioStorage";

export type FarmTask = {
  id: string;
  text: string;
  completed: boolean;
};

export type FarmHandbook = {
  schemaVersion: 1;
  farmName: string;
  farmType: string;
  currentYear: string;
  currentSeason: string;
  communityCenterProgress: string;
  recentNotes: string;
  tasks: FarmTask[];
};

const storageKey = "cozy-island-studio.farm-handbook.v1";
export const legacyFarmId = "legacy";

export type SavedFarm = { id: string; handbook: FarmHandbook };
export type FarmHandbooks = { schemaVersion: 2; activeFarmId: string; farms: SavedFarm[] };

function isFarmTask(value: unknown): value is FarmTask {
  return typeof value === "object" && value !== null &&
    "id" in value && typeof value.id === "string" &&
    "text" in value && typeof value.text === "string" &&
    "completed" in value && typeof value.completed === "boolean";
}

function isFarmHandbook(value: unknown): value is FarmHandbook {
  return typeof value === "object" && value !== null &&
    "schemaVersion" in value && value.schemaVersion === 1 &&
    "farmName" in value && typeof value.farmName === "string" &&
    "farmType" in value && typeof value.farmType === "string" &&
    "currentYear" in value && typeof value.currentYear === "string" &&
    "currentSeason" in value && typeof value.currentSeason === "string" &&
    "communityCenterProgress" in value && typeof value.communityCenterProgress === "string" &&
    "recentNotes" in value && typeof value.recentNotes === "string" &&
    "tasks" in value && Array.isArray(value.tasks) && value.tasks.every(isFarmTask) &&
    new Set(value.tasks.map((task: FarmTask) => task.id)).size === value.tasks.length;
}

export function emptyFarmHandbook(farmName = ""): FarmHandbook {
  return {
    schemaVersion: 1,
    farmName,
    farmType: "",
    currentYear: "",
    currentSeason: "",
    communityCenterProgress: "",
    recentNotes: "",
    tasks: [],
  };
}

function isFarmHandbooks(value: unknown): value is FarmHandbooks {
  if (typeof value !== "object" || value === null ||
    !("schemaVersion" in value) || value.schemaVersion !== 2 ||
    !("activeFarmId" in value) || typeof value.activeFarmId !== "string" ||
    !("farms" in value) || !Array.isArray(value.farms)) return false;
  const isSavedFarm = (farm: unknown): farm is SavedFarm =>
    typeof farm === "object" && farm !== null &&
    "id" in farm && typeof farm.id === "string" && farm.id.length > 0 &&
    "handbook" in farm && isFarmHandbook(farm.handbook);
  const farms: unknown[] = value.farms;
  if (!farms.every(isSavedFarm)) return false;
  const ids = farms.map((farm) => farm.id);
  return new Set(ids).size === ids.length && ids.includes(value.activeFarmId);
}

export function readFarmHandbooks(): FarmHandbooks {
  const saved = window.localStorage.getItem(scopedName(storageKey));
  const value: unknown = saved === null ? emptyFarmHandbook() : JSON.parse(saved);
  if (isFarmHandbook(value)) {
    return { schemaVersion: 2, activeFarmId: legacyFarmId, farms: [{ id: legacyFarmId, handbook: value }] };
  }
  if (isFarmHandbooks(value)) return value;
  throw new Error("Saved farm handbooks have an invalid format.");
}

export function readFarmHandbook(): FarmHandbook {
  const collection = readFarmHandbooks();
  const farm = collection.farms.find((entry) => entry.id === collection.activeFarmId);
  if (!farm) throw new Error("The current farm could not be found.");
  return farm.handbook;
}

export function saveFarmHandbooks(collection: FarmHandbooks) {
  if (!isFarmHandbooks(collection)) throw new Error("The farm handbooks have an invalid format.");
  writeStudioValue("farm_handbook", JSON.stringify(collection));
}

export function saveFarmHandbook(handbook: FarmHandbook, farmId: string) {
  const collection = readFarmHandbooks();
  if (!collection.farms.some((farm) => farm.id === farmId)) {
    throw new Error("This farm no longer exists. Reopen the farm before saving.");
  }
  saveFarmHandbooks({
    ...collection,
    farms: collection.farms.map((farm) => farm.id === farmId ? { ...farm, handbook } : farm),
  });
}
