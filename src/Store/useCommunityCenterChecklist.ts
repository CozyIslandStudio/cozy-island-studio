import { useEffect, useState } from "react";
import {
  communityCenterStorageKey,
  readCommunityCenterItems,
  saveCommunityCenterItems,
} from "./communityCenterStorage";
import { scopedName } from "./studioStorage";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Device storage is unavailable.";
}

type ChecklistState = { checked: string[] | null; error: string | null };

function loadChecklist(): ChecklistState {
  try {
    return { checked: readCommunityCenterItems(), error: null };
  } catch (error) {
    return { checked: null, error: errorMessage(error) };
  }
}

export function useCommunityCenterChecklist() {
  const [state, setState] = useState(loadChecklist);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && (event.key === scopedName(communityCenterStorageKey) || event.key === null)) {
        setState(loadChecklist());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const updateItems = (ids: string[], complete: boolean) => {
    if (!state.checked) return;
    const next = new Set(state.checked);
    ids.forEach((id) => complete ? next.add(id) : next.delete(id));
    const updated = [...next];
    try {
      saveCommunityCenterItems(updated);
      setState({ checked: updated, error: null });
    } catch (error) {
      setState({ ...state, error: `Changes could not be saved: ${errorMessage(error)}` });
    }
  };

  return { checked: state.checked, storageError: state.error, updateItems };
}
