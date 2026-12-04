export const islandLoreStorageKey = "cozy-island-studio.island-lore.v1";

export function readSavedIslandName(): string | null {
  const serialized = window.localStorage.getItem(islandLoreStorageKey);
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
