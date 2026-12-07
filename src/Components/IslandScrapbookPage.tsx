import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { ImagePlus, Images, Save, Trash2 } from "lucide-react";
import "./IslandScrapbookPage.css";
import { beginStudioChange, finishStudioChange, scopedName } from "../Store/studioStorage";
import { legacyFarmId, readFarmHandbooks } from "../Store/farmHandbookStorage";

type ScrapbookEntry = {
  id: string;
  image: Blob;
  title: string;
  tagline: string;
  createdAt: number;
  farmId?: string;
};

type ScrapbookKind = "island" | "farm";

const databaseNames: Record<ScrapbookKind, string> = {
  island: "cozy-island-studio-scrapbook",
  farm: "cozy-island-studio-farm-scrapbook",
};
const objectStoreName = "screenshots";
const supportedImageTypes = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const supportedImageExtensions = new Set(["gif", "jpeg", "jpg", "png", "webp"]);

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function isScrapbookEntryArray(value: unknown): value is ScrapbookEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        "id" in entry &&
        typeof entry.id === "string" &&
        "image" in entry &&
        entry.image instanceof Blob &&
        "title" in entry &&
        typeof entry.title === "string" &&
        "tagline" in entry &&
        typeof entry.tagline === "string" &&
        "createdAt" in entry &&
        typeof entry.createdAt === "number" &&
        Number.isFinite(entry.createdAt) &&
        (!("farmId" in entry) || (typeof entry.farmId === "string" && entry.farmId.length > 0)),
    )
  );
}

function openScrapbookDatabase(kind: ScrapbookKind): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const request = window.indexedDB.open(scopedName(databaseNames[kind]), 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(objectStoreName)) {
        database.createObjectStore(objectStoreName, { keyPath: "id" });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      if (settled) {
        database.close();
        return;
      }
      settled = true;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      reject(
        request.error ?? new Error("The scrapbook database could not be opened."),
      );
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(
        new Error(
          "The scrapbook database is busy in another tab. Close that tab and try again.",
        ),
      );
    };
  });
}

function readScrapbookEntries(
  database: IDBDatabase,
): Promise<ScrapbookEntry[]> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(objectStoreName, "readonly");
    const request = transaction.objectStore(objectStoreName).getAll();

    request.onsuccess = () => {
      const entries: unknown = request.result;
      if (!isScrapbookEntryArray(entries)) {
        reject(new Error("A saved scrapbook entry has an invalid format."));
        return;
      }
      resolve(entries);
    };
    request.onerror = () => {
      reject(
        request.error ?? new Error("The scrapbook entries could not be read."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("The scrapbook read was interrupted."),
      );
    };
  });
}

function saveScrapbookEntries(
  database: IDBDatabase,
  entries: ScrapbookEntry[],
  kind: ScrapbookKind,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const key = kind === "island" ? "island_scrapbook" : "farm_scrapbook";
    beginStudioChange(key);
    const transaction = database.transaction(objectStoreName, "readwrite");
    const store = transaction.objectStore(objectStoreName);
    entries.forEach((entry) => store.put(entry));
    transaction.oncomplete = () => {
      finishStudioChange(key);
      resolve();
    };
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("The scrapbook changes could not be saved."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("The scrapbook save was interrupted."),
      );
    };
  });
}

function deleteScrapbookEntry(
  database: IDBDatabase,
  id: string,
  kind: ScrapbookKind,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const key = kind === "island" ? "island_scrapbook" : "farm_scrapbook";
    beginStudioChange(key);
    const transaction = database.transaction(objectStoreName, "readwrite");
    transaction.objectStore(objectStoreName).delete(id);
    transaction.oncomplete = () => {
      finishStudioChange(key);
      resolve();
    };
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("The screenshot could not be removed."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("The screenshot removal was interrupted."),
      );
    };
  });
}

function isSupportedImage(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return file.type
    ? supportedImageTypes.has(file.type)
    : supportedImageExtensions.has(extension);
}

function ScrapbookImage({ entry, kind }: { entry: ScrapbookEntry; kind: ScrapbookKind }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(entry.image);
    const frame = window.requestAnimationFrame(() => setImageUrl(url));
    return () => {
      window.cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [entry.image]);

  return imageUrl ? (
    <img
      className="scrapbook-image"
      src={imageUrl}
      alt={entry.title.trim() || `${kind === "farm" ? "Farm" : "Island"} screenshot`}
    />
  ) : (
    <div className="scrapbook-image-loading" aria-label="Loading screenshot" />
  );
}

function ScrapbookCard({
  entry,
  index,
  kind,
  onChange,
  onRemove,
}: {
  entry: ScrapbookEntry;
  index: number;
  kind: ScrapbookKind;
  onChange: (
    id: string,
    changes: Partial<Pick<ScrapbookEntry, "title" | "tagline">>,
  ) => void;
  onRemove: (entry: ScrapbookEntry) => void;
}) {
  const addedDate = new Date(entry.createdAt);

  return (
    <article className="scrapbook-card">
      <div className="scrapbook-photo">
        <ScrapbookImage entry={entry} kind={kind} />
        <button
          className="scrapbook-remove"
          type="button"
          aria-label={`Remove screenshot ${entry.title || index + 1}`}
          title="Remove screenshot"
          onClick={() => onRemove(entry)}
        >
          <Trash2 size={15} />
        </button>
      </div>
      <div className="scrapbook-caption">
        <label className="scrapbook-caption-field">
          <span>Moment title</span>
          <input
            aria-label={`Title for screenshot ${index + 1}`}
            value={entry.title}
            placeholder={kind === "farm" ? "A quiet morning on the farm" : "A quiet morning by the sea"}
            onChange={(event) =>
              onChange(entry.id, { title: event.target.value })
            }
          />
        </label>
        <label className="scrapbook-caption-field">
          <span>Tagline</span>
          <textarea
            aria-label={`Tagline for screenshot ${index + 1}`}
            value={entry.tagline}
            placeholder={kind === "farm"
              ? "A little corner of home, nestled among the fields."
              : "A little corner of home, tucked between the waves."}
            rows={3}
            onChange={(event) =>
              onChange(entry.id, { tagline: event.target.value })
            }
          />
        </label>
        <time
          className="scrapbook-date"
          dateTime={addedDate.toISOString()}
        >
          Added {addedDate.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </time>
      </div>
    </article>
  );
}

export default function IslandScrapbookPage({ kind }: { kind: ScrapbookKind }) {
  const [farm] = useState(() => {
    try {
      return { id: kind === "farm" ? readFarmHandbooks().activeFarmId : null, error: null };
    } catch (error) {
      return { id: null, error: getErrorMessage(error, "The current farm is unavailable.") };
    }
  });
  const [database, setDatabase] = useState<IDBDatabase | null>(null);
  const [entries, setEntries] = useState<ScrapbookEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState("Opening your scrapbook...");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const writeRevision = useRef(0);

  useEffect(() => {
    let isActive = true;
    let openedDatabase: IDBDatabase | null = null;

    if (farm.error) {
      const frame = window.requestAnimationFrame(() => {
        setStorageError(`The scrapbook could not be opened: ${farm.error}`);
        setSaveStatus("Storage needs attention");
        setIsLoading(false);
      });
      return () => window.cancelAnimationFrame(frame);
    }
    void openScrapbookDatabase(kind)
      .then(async (opened) => {
        openedDatabase = opened;
        const savedEntries = await readScrapbookEntries(opened);
        if (!isActive) {
          opened.close();
          return;
        }
        setDatabase(opened);
        setEntries(savedEntries
          .filter((entry) => kind !== "farm" || (entry.farmId ?? legacyFarmId) === farm.id)
          .sort((first, second) => second.createdAt - first.createdAt));
        setSaveStatus("Saved on this device");
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        openedDatabase?.close();
        if (!isActive) return;
        setStorageError(
          `The scrapbook could not be opened: ${getErrorMessage(error, "device storage is unavailable.")}`,
        );
        setSaveStatus("Storage needs attention");
        setIsLoading(false);
      });

    return () => {
      isActive = false;
      openedDatabase?.close();
    };
  }, [kind, farm]);

  const uploadImages = async (files: File[]) => {
    if (files.length === 0) return;
    if (!database) {
      setStorageError("The scrapbook is not ready to save screenshots yet.");
      return;
    }

    const unsupportedFiles = files.filter((file) => !isSupportedImage(file));
    if (unsupportedFiles.length > 0) {
      setStorageError(
        `Choose PNG, JPEG, WebP, or GIF screenshots. Unsupported: ${unsupportedFiles.map((file) => file.name).join(", ")}.`,
      );
      return;
    }

    const createdAt = Date.now();
    const newEntries = files.map((file, index) => ({
      id: crypto.randomUUID(),
      image: file,
      title: file.name.replace(/\.[^.]+$/, ""),
      tagline: "",
      createdAt: createdAt + index,
      ...(kind === "farm" && farm.id ? { farmId: farm.id } : {}),
    }));
    const revision = ++writeRevision.current;
    setStorageError(null);
    setSaveStatus("Saving screenshots...");
    setIsUploading(true);

    try {
      await saveScrapbookEntries(database, newEntries, kind);
      setEntries((current) =>
        [...newEntries, ...current].sort(
          (first, second) => second.createdAt - first.createdAt,
        ),
      );
      if (revision === writeRevision.current) {
        setSaveStatus("Saved on this device");
      }
    } catch (error) {
      if (revision === writeRevision.current) {
        setStorageError(
          `The screenshots could not be saved: ${getErrorMessage(error, "device storage is unavailable.")}`,
        );
        setSaveStatus("Storage needs attention");
      }
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    void uploadImages(files);
  };

  const updateEntry = (
    id: string,
    changes: Partial<Pick<ScrapbookEntry, "title" | "tagline">>,
  ) => {
    if (!database) return;
    const entry = entries.find((current) => current.id === id);
    if (!entry) return;

    const updatedEntry = { ...entry, ...changes };
    const revision = ++writeRevision.current;
    setEntries((current) =>
      current.map((currentEntry) =>
        currentEntry.id === id ? updatedEntry : currentEntry,
      ),
    );
    setStorageError(null);
    setSaveStatus("Saving changes...");

    void saveScrapbookEntries(database, [updatedEntry], kind)
      .then(() => {
        if (revision !== writeRevision.current) return;
        setSaveStatus("Saved on this device");
      })
      .catch((error: unknown) => {
        if (revision !== writeRevision.current) return;
        setStorageError(
          `The caption could not be saved: ${getErrorMessage(error, "device storage is unavailable.")}`,
        );
        setSaveStatus("Storage needs attention");
      });
  };

  const removeEntry = async (entry: ScrapbookEntry) => {
    if (!database) return;
    const revision = ++writeRevision.current;
    setStorageError(null);
    setSaveStatus("Removing screenshot...");

    try {
      await deleteScrapbookEntry(database, entry.id, kind);
      setEntries((current) =>
        current.filter((currentEntry) => currentEntry.id !== entry.id),
      );
      if (revision === writeRevision.current) {
        setSaveStatus("Saved on this device");
      }
    } catch (error) {
      if (revision === writeRevision.current) {
        setStorageError(
          `The screenshot could not be removed: ${getErrorMessage(error, "device storage is unavailable.")}`,
        );
        setSaveStatus("Storage needs attention");
      }
    }
  };

  return (
    <div className="scrapbook-page">
      <div className="scrapbook-content">
        <header className="scrapbook-hero">
          <div className="scrapbook-hero-copy">
            <span className="scrapbook-eyebrow">
              <Images size={15} />
              {kind === "farm" ? "FARM MEMORIES" : "ISLAND MEMORIES"}
            </span>
            <h1>{kind === "farm" ? "Farm scrapbook" : "Island scrapbook"}</h1>
            <p>
              Keep your favorite in-game moments close. Add screenshots, give
              each one a title, and write a little line about the memory.
            </p>
          </div>
          <div className="scrapbook-upload-area">
            <input
              ref={fileInputRef}
              className="scrapbook-file-input"
              type="file"
              accept=".gif,.jpeg,.jpg,.png,.webp,image/gif,image/jpeg,image/png,image/webp"
              multiple
              aria-label="Choose game screenshots"
              onChange={handleFileChange}
            />
            <button
              className="scrapbook-upload-button"
              type="button"
              disabled={isLoading || !database || isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={17} />
              {isUploading ? "Adding screenshots..." : "Add screenshots"}
            </button>
            <span>PNG, JPEG, WebP, or GIF · Saved on this device</span>
          </div>
        </header>

        <div className="scrapbook-toolbar">
          <div>
            <h2>Your {kind} moments</h2>
            <p>
              {entries.length} {entries.length === 1 ? "memory" : "memories"}
            </p>
          </div>
          <div
            className={`scrapbook-save-status${storageError ? " scrapbook-save-status-error" : ""}`}
            role={storageError ? "alert" : "status"}
          >
            <Save size={14} />
            <span>{saveStatus}</span>
          </div>
        </div>

        {storageError && (
          <p className="scrapbook-error" role="alert">
            {storageError}
          </p>
        )}

        {isLoading ? (
          <div className="scrapbook-empty">
            <Images size={28} />
            <p>Opening your scrapbook...</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="scrapbook-empty">
            <span className="scrapbook-empty-icon">
              <Images size={27} />
            </span>
            <h2>Your first page is waiting</h2>
            <p>
              {kind === "farm"
                ? "Add a screenshot of a favorite farm view, a quiet sunset, or a memorable moment."
                : "Add a screenshot of a favorite build, a quiet sunset, or a moment with your villagers."}
            </p>
            <button
              className="scrapbook-upload-button scrapbook-empty-button"
              type="button"
              disabled={!database || isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus size={16} />
              Choose a screenshot
            </button>
          </div>
        ) : (
          <div className="scrapbook-grid">
            {entries.map((entry, index) => (
              <ScrapbookCard
                key={entry.id}
                entry={entry}
                index={index}
                kind={kind}
                onChange={updateEntry}
                onRemove={(entryToRemove) => void removeEntry(entryToRemove)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
