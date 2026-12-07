import { scopedName, writeStudioValue } from "./studioStorage";
import { legacyFarmId } from "./farmHandbookStorage";

const storageKey = "cozy-island-studio.community-center.v1";

type FarmChecklist = { farmId: string; items: string[] };

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function readChecklists(): FarmChecklist[] {
  const saved = window.localStorage.getItem(scopedName(storageKey));
  if (saved === null) return [];
  const value: unknown = JSON.parse(saved);
  if (isStringArray(value)) return [{ farmId: legacyFarmId, items: value }];
  const isChecklist = (entry: unknown): entry is FarmChecklist =>
    typeof entry === "object" && entry !== null &&
    "farmId" in entry && typeof entry.farmId === "string" && entry.farmId.length > 0 &&
    "items" in entry && isStringArray(entry.items);
  if (typeof value === "object" && value !== null &&
    "schemaVersion" in value && value.schemaVersion === 2 &&
    "farms" in value && Array.isArray(value.farms) && value.farms.every(isChecklist) &&
    new Set(value.farms.map((farm) => farm.farmId)).size === value.farms.length) {
    return value.farms;
  }
  throw new Error("Saved checklist has an invalid format.");
}

export function readCommunityCenterItems(farmId: string): string[] {
  return readChecklists().find((farm) => farm.farmId === farmId)?.items ?? [];
}

export function saveCommunityCenterItems(farmId: string, items: string[]) {
  const farms = readChecklists().filter((farm) => farm.farmId !== farmId);
  farms.push({ farmId, items });
  writeStudioValue("community_center", JSON.stringify({ schemaVersion: 2, farms }));
}

export { storageKey as communityCenterStorageKey };
