const storageKey = "cozy-island-studio.community-center.v1";

export function readCommunityCenterItems(): string[] {
  const saved = window.localStorage.getItem(storageKey);
  if (saved === null) return [];
  const value: unknown = JSON.parse(saved);
  if (!Array.isArray(value) || !value.every((id) => typeof id === "string")) {
    throw new Error("Saved checklist has an invalid format.");
  }
  return value;
}

export function saveCommunityCenterItems(items: string[]) {
  window.localStorage.setItem(storageKey, JSON.stringify(items));
}

export { storageKey as communityCenterStorageKey };
