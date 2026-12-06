import type { IslandDesignSnapshot } from "../Types/IslandObject";
import { isIslandDesignSnapshot } from "./islandVersionStorage";
import { localKeys, scopedName, writeStudioValue } from "./studioStorage";

export type IslandDraft = {
  schemaVersion: 1;
  name: string;
  activeVersionId: string | null;
  savedDesignJson: string;
  design: IslandDesignSnapshot;
};

export function readIslandDraft(): IslandDraft | null {
  const saved = window.localStorage.getItem(scopedName(localKeys.island_draft!));
  if (saved === null) return null;
  const value: unknown = JSON.parse(saved);
  if (
    typeof value !== "object" || value === null ||
    !("schemaVersion" in value) || value.schemaVersion !== 1 ||
    !("name" in value) || typeof value.name !== "string" ||
    !("activeVersionId" in value) ||
    !(value.activeVersionId === null || typeof value.activeVersionId === "string") ||
    !("savedDesignJson" in value) || typeof value.savedDesignJson !== "string" ||
    !("design" in value) || !isIslandDesignSnapshot(value.design)
  ) {
    throw new Error("The saved island draft has an invalid format.");
  }
  if (value.savedDesignJson !== "" && !isIslandDesignSnapshot(JSON.parse(value.savedDesignJson))) {
    throw new Error("The saved island draft baseline has an invalid format.");
  }
  return {
    schemaVersion: 1,
    name: value.name,
    activeVersionId: value.activeVersionId,
    savedDesignJson: value.savedDesignJson,
    design: value.design,
  };
}

export function saveIslandDraft(draft: IslandDraft) {
  writeStudioValue("island_draft", JSON.stringify(draft));
}
