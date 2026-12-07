import { createClient } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import {
  clearStorageAccount,
  documentKeys,
  imageStores,
  localKeys,
  readImageRecords,
  replaceImageRecords,
  scopedName,
  setStorageAccount,
} from "./studioStorage";
import type { ImageRecord, StudioDocumentKey } from "./studioStorage";

type CloudImage = {
  id: string;
  path: string;
  type: string;
  metadata: Record<string, unknown>;
};

type CloudContent = {
  schemaVersion: 1;
  value: string | null;
  images: CloudImage[];
};

type DocumentState = {
  revision: number;
  generation: number;
  dirty: boolean;
  importing: boolean;
  importingEmpty: boolean;
};

type CloudDocument = { revision: number; content: CloudContent };

export type SyncStatus = {
  pending: StudioDocumentKey[];
  conflicts: StudioDocumentKey[];
  errors: string[];
  syncing: boolean;
};

const labels: Record<StudioDocumentKey, string> = {
  island_lore: "Island Handbook and images",
  island_versions: "saved island versions",
  island_draft: "current island draft",
  farm_handbook: "Farm Handbook",
  community_center: "Community Center",
  island_scrapbook: "Island Scrapbook",
  farm_scrapbook: "Farm Scrapbook",
};
const farmKeys: StudioDocumentKey[] = ["farm_handbook", "community_center", "farm_scrapbook"];

export function documentLabel(key: StudioDocumentKey) {
  return labels[key];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function studioErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (isRecord(error) && typeof error.message === "string") return error.message;
  return String(error);
}

function parseContent(
  key: StudioDocumentKey,
  value: unknown,
  userId: string,
): CloudContent {
  if (
    !isRecord(value) || value.schemaVersion !== 1 ||
    !(value.value === null || typeof value.value === "string") ||
    !Array.isArray(value.images) ||
    (!imageStores[key] && value.images.length !== 0) ||
    (!localKeys[key] && value.value !== null)
  ) {
    throw new Error(`The cloud ${labels[key]} has an unsupported format.`);
  }
  if (typeof value.value === "string") {
    try {
      JSON.parse(value.value);
    } catch {
      throw new Error(`The cloud ${labels[key]} contains invalid data.`);
    }
  }
  const images: CloudImage[] = value.images.map((image: unknown) => {
    if (
      !isRecord(image) || typeof image.id !== "string" ||
      typeof image.path !== "string" ||
      !image.path.startsWith(`${userId}/${key}/`) ||
      typeof image.type !== "string" || !isRecord(image.metadata) ||
      "id" in image.metadata || "image" in image.metadata ||
      (key !== "island_lore" &&
        (typeof image.metadata.title !== "string" ||
          typeof image.metadata.tagline !== "string" ||
          typeof image.metadata.createdAt !== "number" ||
          !Number.isFinite(image.metadata.createdAt)))
    ) {
      throw new Error(`An image in the cloud ${labels[key]} has an invalid format.`);
    }
    return {
      id: image.id,
      path: image.path,
      type: image.type,
      metadata: image.metadata,
    };
  });
  if (new Set(images.map((image) => image.id)).size !== images.length) {
    throw new Error(`The cloud ${labels[key]} has duplicate images.`);
  }
  return { schemaVersion: 1, value: value.value, images };
}

function emptyState(): DocumentState {
  return { revision: 0, generation: 0, dirty: false, importing: false, importingEmpty: false };
}

export class StudioSync {
  private readonly userId: string;
  private readonly onStatus: (status: SyncStatus) => void;
  private readonly client;
  private readonly states = new Map<StudioDocumentKey, DocumentState>();
  private readonly knownImages = new Set<string>();
  private readonly errors = new Map<StudioDocumentKey, string>();
  private readonly conflicts = new Set<StudioDocumentKey>();
  private timer: number | null = null;
  private worker: Promise<void> | null = null;
  private stopped = false;
  private initialization: Promise<void> | null = null;
  private releaseLock: (() => void) | null = null;
  private lockTask: Promise<void> | null = null;
  private changeHandler: ((key: StudioDocumentKey, schedule: boolean) => void) | null = null;

  constructor(
    userId: string,
    onStatus: (status: SyncStatus) => void,
  ) {
    this.userId = userId;
    this.onStatus = onStatus;
    this.client = createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
      {
        accessToken: async () => {
          const { data, error } = await supabase.auth.getSession();
          if (error) throw error;
          if (!data.session || data.session.user.id !== this.userId) {
            throw new Error("The signed-in account changed. Sign in again to sync.");
          }
          return data.session.access_token;
        },
      },
    );
  }

  private stateKey(key: StudioDocumentKey) {
    return scopedName(`cozy-island-studio.sync-state.${key}`, this.userId);
  }

  private loadState(key: StudioDocumentKey): DocumentState {
    const stored = window.localStorage.getItem(this.stateKey(key));
    if (stored === null) return emptyState();
    const value: unknown = JSON.parse(stored);
    if (
      !isRecord(value) || !Number.isSafeInteger(value.revision) ||
      Number(value.revision) < 0 || !Number.isSafeInteger(value.generation) ||
      Number(value.generation) < 0 || typeof value.dirty !== "boolean" ||
      typeof value.importing !== "boolean" ||
      ("importingEmpty" in value && typeof value.importingEmpty !== "boolean")
    ) {
      throw new Error(`The local sync state for ${labels[key]} is invalid.`);
    }
    return {
      revision: Number(value.revision),
      generation: Number(value.generation),
      dirty: value.dirty,
      importing: value.importing,
      importingEmpty: "importingEmpty" in value && value.importingEmpty === true,
    };
  }

  private saveState(key: StudioDocumentKey, state: DocumentState) {
    window.localStorage.setItem(this.stateKey(key), JSON.stringify(state));
    this.states.set(key, state);
  }

  private publish() {
    this.onStatus({
      pending: documentKeys.filter((key) => this.states.get(key)?.dirty),
      conflicts: [...this.conflicts],
      errors: [...this.errors.values()],
      syncing: this.worker !== null,
    });
  }

  private async lockAccount() {
    if (!navigator.locks) {
      throw new Error("This browser cannot safely lock account storage. Use a current browser or continue as a guest.");
    }
    let report: (acquired: boolean) => void = () => {};
    let lockError: unknown = null;
    const acquired = new Promise<boolean>((resolve) => { report = resolve; });
    this.lockTask = navigator.locks.request(
      `cozy-island-studio.account.${this.userId}`,
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          report(false);
          return;
        }
        await new Promise<void>((resolve) => {
          this.releaseLock = resolve;
          report(true);
        });
      },
    ).catch((error: unknown) => {
      lockError = error;
      report(false);
    });
    if (!await acquired) {
      await this.lockTask;
      if (lockError) throw lockError;
      throw new Error("This account is open in another tab. Close that tab before using it here.");
    }
  }

  private ensureActive() {
    if (this.stopped) throw new Error("Account synchronization was stopped.");
  }

  private async fetchCloud() {
    const { data, error } = await this.client
      .from("cozy_studio_documents")
      .select("document_key, content, revision")
      .eq("user_id", this.userId);
    if (error) throw error;
    const documents = new Map<StudioDocumentKey, CloudDocument>();
    for (const row of data) {
      if (!documentKeys.includes(row.document_key as StudioDocumentKey)) {
        throw new Error("The account contains an unknown studio document.");
      }
      const key = row.document_key as StudioDocumentKey;
      if (documents.has(key) || !Number.isSafeInteger(row.revision) || row.revision < 1) {
        throw new Error(`The cloud revision for ${labels[key]} is invalid.`);
      }
      const content = parseContent(key, row.content, this.userId);
      documents.set(key, { revision: row.revision, content });
      content.images.forEach((image) => this.knownImages.add(image.path));
    }
    return documents;
  }

  private async hydrate(key: StudioDocumentKey, document?: CloudDocument) {
    const records: ImageRecord[] = [];
    for (const image of document?.content.images ?? []) {
      const { data, error } = await this.client.storage
        .from("cozy-studio-user-images")
        .download(image.path);
      if (error) throw error;
      this.ensureActive();
      records.push({
        ...image.metadata,
        id: image.id,
        image: new Blob([data], { type: image.type }),
      });
    }
    this.ensureActive();
    await replaceImageRecords(key, this.userId, records);
    this.ensureActive();
    const name = localKeys[key];
    if (name) {
      const localName = scopedName(name, this.userId);
      const value = document?.content.value ?? null;
      if (value === null) window.localStorage.removeItem(localName);
      else window.localStorage.setItem(localName, value);
    }
    const previous = this.states.get(key) ?? emptyState();
    this.saveState(key, {
      ...previous,
      revision: document?.revision ?? 0,
      dirty: false,
      importing: false,
      importingEmpty: false,
    });
  }

  private async importGuest(key: StudioDocumentKey, allowEmpty = false) {
    const name = localKeys[key];
    const value = name ? window.localStorage.getItem(name) : null;
    const images = await readImageRecords(key, null);
    this.ensureActive();
    const empty = value === null && images.length === 0;
    if (empty && !allowEmpty) return false;
    const current = this.states.get(key) ?? emptyState();
    this.saveState(key, {
      ...current,
      dirty: true,
      importing: true,
      importingEmpty: empty,
      generation: current.generation + 1,
    });
    await replaceImageRecords(key, this.userId, images);
    this.ensureActive();
    if (name) {
      const localName = scopedName(name, this.userId);
      if (value === null) window.localStorage.removeItem(localName);
      else window.localStorage.setItem(localName, value);
    }
    const imported = this.states.get(key);
    if (!imported) throw new Error("Import state is missing.");
    this.saveState(key, { ...imported, importing: false, importingEmpty: false });
    return true;
  }

  async start() {
    const initialization = this.initialize();
    this.initialization = initialization;
    try {
      await initialization;
    } finally {
      this.initialization = null;
    }
  }

  private async initialize() {
    await this.lockAccount();
    this.ensureActive();
    const documents = await this.fetchCloud();
    this.ensureActive();
    for (const key of documentKeys) {
      this.ensureActive();
      const state = this.loadState(key);
      this.states.set(key, state);
      const document = documents.get(key);
      if (state.importing && !await this.importGuest(key, state.importingEmpty)) {
        throw new Error(`The guest ${labels[key]} needed to finish an import is no longer available.`);
      }
      const latest = this.states.get(key);
      if (!latest) throw new Error("Sync state is missing.");
      if (latest.dirty) {
        if (latest.revision !== (document?.revision ?? 0)) this.conflicts.add(key);
      } else {
        await this.hydrate(key, document);
      }
    }

    const farmImportKey = scopedName("cozy-island-studio.farm-import-pending.v1", this.userId);
    const guestFarmPresence = async () => {
      const presence: boolean[] = [];
      for (const key of farmKeys) {
        const name = localKeys[key];
        const value = name ? window.localStorage.getItem(name) : null;
        const images = await readImageRecords(key, null);
        this.ensureActive();
        presence.push(value !== null || images.length > 0);
      }
      return presence;
    };
    const finishFarmImport = async (expected: boolean[]) => {
      if (farmKeys.some((key) => this.conflicts.has(key))) {
        throw new Error("The interrupted farm import cannot continue because account farm data changed on another device.");
      }
      const current = await guestFarmPresence();
      if (current.some((present, index) => present !== expected[index])) {
        throw new Error("The guest farm data changed before its import could finish. Restore the original guest data before retrying.");
      }
      for (let index = 0; index < farmKeys.length; index += 1) {
        if (!await this.importGuest(farmKeys[index], !expected[index])) {
          throw new Error(`The guest ${labels[farmKeys[index]]} needed to finish an import is no longer available.`);
        }
      }
      window.localStorage.removeItem(farmImportKey);
    };
    const pendingFarmImport = window.localStorage.getItem(farmImportKey);
    if (pendingFarmImport !== null) {
      const pending: unknown = JSON.parse(pendingFarmImport);
      if (!isRecord(pending) || pending.schemaVersion !== 1 || !Array.isArray(pending.hasData) ||
        pending.hasData.length !== farmKeys.length || !pending.hasData.every((value: unknown) => typeof value === "boolean")) {
        throw new Error("The farm import state is invalid.");
      }
      await finishFarmImport(pending.hasData);
    }

    const promptKey = scopedName("cozy-island-studio.import-prompted.v1", this.userId);
    if (window.localStorage.getItem(promptKey) !== "yes") {
      let skippedPending = false;
      for (const key of documentKeys) {
        if (key === "community_center" || key === "farm_scrapbook") continue;
        if (key === "farm_handbook") {
          const presence = await guestFarmPresence();
          if (!presence.some(Boolean)) continue;
          if (farmKeys.some((farmKey) => this.states.get(farmKey)?.dirty)) {
            skippedPending = true;
            continue;
          }
          if (window.confirm("Import this device's guest farms, Community Center checklists, and farm scrapbooks together? This replaces all three account sections, including sections that are empty on this device. Guest data stays on this device.")) {
            window.localStorage.setItem(farmImportKey, JSON.stringify({ schemaVersion: 1, hasData: presence }));
            await finishFarmImport(presence);
          }
          continue;
        }
        const name = localKeys[key];
        const guestValue = name ? window.localStorage.getItem(name) : null;
        const guestImages = await readImageRecords(key, null);
        this.ensureActive();
        if (guestValue === null && guestImages.length === 0) continue;
        if (this.states.get(key)?.dirty) {
          skippedPending = true;
          continue;
        }
        const replacement = documents.has(key)
          ? " This replaces the account's existing data for this section."
          : "";
        if (window.confirm(`Import this device's guest ${labels[key]} into your account?${replacement} Guest data stays on this device.`)) {
          await this.importGuest(key);
        }
      }
      if (!skippedPending) window.localStorage.setItem(promptKey, "yes");
    }
    this.ensureActive();
    this.changeHandler = (key, schedule) => {
      if (schedule) {
        this.schedule();
        return;
      }
      const state = this.states.get(key);
      if (!state || this.stopped) throw new Error("Account storage is not ready.");
      this.saveState(key, { ...state, dirty: true, generation: state.generation + 1 });
      this.publish();
    };
    setStorageAccount(this.userId, this.changeHandler);
    this.publish();
    this.schedule();
  }

  private schedule() {
    if (this.stopped || this.timer !== null) return;
    this.timer = window.setTimeout(() => {
      this.timer = null;
      if (!this.worker) {
        this.worker = this.flush().finally(() => {
          this.worker = null;
          this.publish();
          if (!this.stopped && documentKeys.some((key) =>
            this.states.get(key)?.dirty && !this.conflicts.has(key) && !this.errors.has(key)
          )) this.schedule();
        });
        this.publish();
      }
    }, 1000);
  }

  private async snapshot(key: StudioDocumentKey): Promise<CloudContent> {
    const name = localKeys[key];
    const value = name ? window.localStorage.getItem(scopedName(name, this.userId)) : null;
    if (value !== null) JSON.parse(value);
    const images: CloudImage[] = [];
    for (const record of await readImageRecords(key, this.userId)) {
      const bytes = await record.image.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const path = `${this.userId}/${key}/${hash}`;
      if (!this.knownImages.has(path)) {
        const { error } = await this.client.storage
          .from("cozy-studio-user-images")
          .upload(path, record.image, {
            upsert: true,
            contentType: record.image.type || "application/octet-stream",
          });
        if (error) throw error;
        this.knownImages.add(path);
      }
      const { id, image, ...metadata } = record;
      images.push({ id, path, type: image.type, metadata });
    }
    return parseContent(key, { schemaVersion: 1, value, images }, this.userId);
  }

  private async flush() {
    for (const key of documentKeys) {
      const state = this.states.get(key);
      if (this.stopped || !state?.dirty || state.importing || this.conflicts.has(key) || this.errors.has(key)) continue;
      try {
        const content = await this.snapshot(key);
        if (this.stopped) return;
        const { data, error } = await this.client.rpc("save_cozy_studio_document", {
          p_document_key: key,
          p_content: content,
          p_expected_revision: state.revision,
        });
        if (error) {
          if (error.code === "40001") {
            this.conflicts.add(key);
            continue;
          }
          throw error;
        }
        if (!Number.isSafeInteger(data) || data < 1) throw new Error("The server returned an invalid revision.");
        const current = this.states.get(key);
        if (!current) throw new Error("Sync state is missing.");
        this.saveState(key, {
          ...current,
          revision: data,
          dirty: current.generation !== state.generation,
        });
      } catch (error) {
        this.errors.set(key, `${labels[key]}: ${studioErrorMessage(error)}`);
      }
      this.publish();
    }
  }

  retry() {
    this.errors.clear();
    this.publish();
    this.schedule();
  }

  async resolveConflict(key: StudioDocumentKey, useDevice: boolean) {
    if (!this.conflicts.has(key)) return;
    const documents = await this.fetchCloud();
    const document = documents.get(key);
    if (useDevice) {
      const state = this.states.get(key);
      if (!state) throw new Error("Sync state is missing.");
      this.saveState(key, { ...state, revision: document?.revision ?? 0 });
    } else {
      await this.hydrate(key, document);
    }
    this.conflicts.delete(key);
    this.publish();
    if (useDevice) this.schedule();
  }

  async stop() {
    this.stopped = true;
    if (this.changeHandler) clearStorageAccount(this.changeHandler);
    if (this.timer !== null) window.clearTimeout(this.timer);
    if (this.initialization) {
      await this.initialization.then(() => undefined, () => undefined);
    }
    if (this.worker) await this.worker;
    this.releaseLock?.();
    if (this.lockTask) await this.lockTask;
  }
}
