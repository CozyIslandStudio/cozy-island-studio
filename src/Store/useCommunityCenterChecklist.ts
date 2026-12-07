import { useEffect, useState } from "react";
import {
  communityCenterStorageKey,
  readCommunityCenterItems,
  saveCommunityCenterItems,
} from "./communityCenterStorage";
import { scopedName } from "./studioStorage";
import { readFarmHandbooks } from "./farmHandbookStorage";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Device storage is unavailable.";
}

type ChecklistState = { checked: string[] | null; error: string | null };

function loadChecklist(farmId: string | null, farmError: string | null): ChecklistState {
  try {
    if (!farmId) throw new Error(farmError ?? "The current farm is unavailable.");
    return { checked: readCommunityCenterItems(farmId), error: null };
  } catch (error) {
    return { checked: null, error: errorMessage(error) };
  }
}

export function useCommunityCenterChecklist() {
  const [farm] = useState(() => {
    try {
      return { id: readFarmHandbooks().activeFarmId, error: null };
    } catch (error) {
      return { id: null, error: errorMessage(error) };
    }
  });
  const [state, setState] = useState(() => loadChecklist(farm.id, farm.error));

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && (event.key === scopedName(communityCenterStorageKey) || event.key === null)) {
        setState(loadChecklist(farm.id, farm.error));
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, [farm]);

  const updateItems = (ids: string[], complete: boolean) => {
    if (!state.checked || !farm.id) return;
    const next = new Set(state.checked);
    ids.forEach((id) => complete ? next.add(id) : next.delete(id));
    const updated = [...next];
    try {
      saveCommunityCenterItems(farm.id, updated);
      setState({ checked: updated, error: null });
    } catch (error) {
      setState({ ...state, error: `Changes could not be saved: ${errorMessage(error)}` });
    }
  };

  return { checked: state.checked, storageError: state.error, updateItems };
}
