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

export function readFarmHandbook(): FarmHandbook {
  const saved = window.localStorage.getItem(scopedName(storageKey));
  if (saved === null) {
    return {
      schemaVersion: 1,
      farmName: "",
      farmType: "",
      currentYear: "",
      currentSeason: "",
      communityCenterProgress: "",
      recentNotes: "",
      tasks: [],
    };
  }
  const value: unknown = JSON.parse(saved);
  if (!isFarmHandbook(value)) {
    throw new Error("Saved farm handbook has an invalid format.");
  }
  return value;
}

export function saveFarmHandbook(handbook: FarmHandbook) {
  writeStudioValue("farm_handbook", JSON.stringify(handbook));
}
