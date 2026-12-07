export type StudioDocumentKey =
  | "island_lore"
  | "island_versions"
  | "island_draft"
  | "farm_handbook"
  | "community_center"
  | "island_scrapbook"
  | "farm_scrapbook";

export const documentKeys: StudioDocumentKey[] = [
  "island_lore",
  "island_versions",
  "island_draft",
  "farm_handbook",
  "community_center",
  "island_scrapbook",
  "farm_scrapbook",
];

export const localKeys: Partial<Record<StudioDocumentKey, string>> = {
  island_lore: "cozy-island-studio.island-lore.v1",
  island_versions: "cozy-island-studio.saved-versions.v1",
  island_draft: "cozy-island-studio.island-draft.v1",
  farm_handbook: "cozy-island-studio.farm-handbook.v1",
  community_center: "cozy-island-studio.community-center.v1",
};

export const imageStores: Partial<
  Record<StudioDocumentKey, { database: string; store: string }>
> = {
  island_lore: {
    database: "cozy-island-studio-island-lore-image",
    store: "images",
  },
  island_scrapbook: {
    database: "cozy-island-studio-scrapbook",
    store: "screenshots",
  },
  farm_scrapbook: {
    database: "cozy-island-studio-farm-scrapbook",
    store: "screenshots",
  },
};

let activeAccount: string | null = null;
let onChange: ((key: StudioDocumentKey, schedule: boolean) => void) | null = null;

export function scopedName(name: string, account = activeAccount): string {
  return account === null ? name : `${name}.account.${account}`;
}

export function setStorageAccount(
  account: string | null,
  changeHandler: typeof onChange = null,
) {
  activeAccount = account;
  onChange = changeHandler;
}

export function clearStorageAccount(changeHandler: NonNullable<typeof onChange>) {
  if (onChange === changeHandler) setStorageAccount(null);
}

export function beginStudioChange(key: StudioDocumentKey) {
  onChange?.(key, false);
}

export function finishStudioChange(key: StudioDocumentKey) {
  onChange?.(key, true);
}

export function writeStudioValue(key: StudioDocumentKey, value: string) {
  const name = localKeys[key];
  if (!name) throw new Error(`No local storage key for ${key}.`);
  if (window.localStorage.getItem(scopedName(name)) === value) return;
  beginStudioChange(key);
  window.localStorage.setItem(scopedName(name), value);
  finishStudioChange(key);
}

export async function clearAccountLocalData(account: string, onBlocked: () => void): Promise<void> {
  const keys = [
    ...Object.values(localKeys),
    ...documentKeys.map((key) => `cozy-island-studio.sync-state.${key}`),
    "cozy-island-studio.farm-import-pending.v1",
    "cozy-island-studio.import-prompted.v1",
  ];
  for (const key of keys) {
    window.localStorage.removeItem(scopedName(key, account));
  }

  for (const config of Object.values(imageStores)) {
    await new Promise<void>((resolve, reject) => {
      const request = window.indexedDB.deleteDatabase(scopedName(config.database, account));
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error ?? new Error("Could not remove account image storage."));
      request.onblocked = onBlocked;
    });
  }
}

export type ImageRecord = { id: string; image: Blob; [key: string]: unknown };

export async function readImageRecords(
  key: StudioDocumentKey,
  account: string | null,
): Promise<ImageRecord[]> {
  const config = imageStores[key];
  if (!config) return [];
  const database = await openImageStore(config, account);
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(config.store, "readonly");
      const request = transaction.objectStore(config.store).getAll();
      request.onerror = () => reject(request.error ?? new Error("Could not read images."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Image read was interrupted."));
      request.onsuccess = () => {
        const records: unknown = request.result;
        if (!Array.isArray(records) || !records.every(
          (record: unknown) =>
            typeof record === "object" && record !== null &&
            "id" in record && typeof record.id === "string" &&
            "image" in record && record.image instanceof Blob,
        )) {
          reject(new Error("Saved images have an invalid format."));
          return;
        }
        resolve(records);
      };
    });
  } finally {
    database.close();
  }
}

export async function replaceImageRecords(
  key: StudioDocumentKey,
  account: string,
  records: ImageRecord[],
): Promise<void> {
  const config = imageStores[key];
  if (!config) {
    if (records.length) throw new Error("Unexpected images in document.");
    return;
  }
  const database = await openImageStore(config, account);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(config.store, "readwrite");
      const store = transaction.objectStore(config.store);
      store.clear();
      records.forEach((record) => store.put(record));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save images."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Image save was interrupted."));
    });
  } finally {
    database.close();
  }
}

function openImageStore(
  config: { database: string; store: string },
  account: string | null,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const request = window.indexedDB.open(scopedName(config.database, account), 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(config.store)) {
        request.result.createObjectStore(config.store, { keyPath: "id" });
      }
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(request.error ?? new Error("Could not open image storage."));
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(new Error("Image storage is open in another tab. Close it and retry."));
    };
  });
}
