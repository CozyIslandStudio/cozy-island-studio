import { localKeys, scopedName } from "./studioStorage";

export const islandLoreStorageKey = localKeys.island_lore!;

export function readSavedIslandName(): string | null {
  const serialized = window.localStorage.getItem(scopedName(islandLoreStorageKey));
  if (serialized === null) return null;

  const value: unknown = JSON.parse(serialized);
  if (
    typeof value !== "object" ||
    value === null ||
    !("islandName" in value) ||
    typeof value.islandName !== "string"
  ) {
    throw new Error("Saved island lore has an invalid island name.");
  }

  return value.islandName.trim() || null;
}
