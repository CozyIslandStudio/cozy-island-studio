import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ImagePlus,
  Map,
  Palette,
  Plus,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import { islandLoreStorageKey } from "../Store/islandLoreStorage";
import { beginStudioChange, finishStudioChange, scopedName, writeStudioValue } from "../Store/studioStorage";
import "./IslandLorePage.css";

type StoryEntry = {
  id: string;
  name: string;
  description: string;
};

type VillagerEntry = {
  id: string;
  name: string;
  species: string;
  personality: string;
  occupation: string;
  home: string;
  relationships: string;
  history: string;
};

type BusinessEntry = {
  id: string;
  name: string;
  owner: string;
  description: string;
};

type TimelineEntry = {
  id: string;
  year: string;
  event: string;
};

type NpcGroupId =
  | "resident-services"
  | "airport"
  | "museum"
  | "nooks-cranny"
  | "able-sisters"
  | "harbor-visitors"
  | "community-visitors"
  | "seasonal-officials";

type NpcEntry = {
  id: string;
  name: string;
  role: string;
  description: string;
};

type NpcGroup = {
  id: NpcGroupId;
  title: string;
  entries: NpcEntry[];
};

type VillagerOverview = {
  role: string;
  description: string;
};

type HandbookHeader = {
  label: string;
  title: string;
  description: string;
};

type LandmarkId =
  | "residentServices"
  | "airport"
  | "museum"
  | "hotel"
  | "ableSisters"
  | "nooksCranny";

interface IslandLore {
  schemaVersion: 3;
  handbookHeader: HandbookHeader;
  islandName: string;
  nameOrigin: string;
  motto: string;
  foundingStory: string;
  regions: StoryEntry[];
  landmarks: Record<LandmarkId, string>;
  islandAge: string;
  historicalEvents: StoryEntry[];
  localLegends: string[];
  representative: string;
  formerLeaders: string[];
  councilMembers: string[];
  officials: NpcGroup[];
  villagerOverview: VillagerOverview;
  villagers: VillagerEntry[];
  businesses: BusinessEntry[];
  festivals: StoryEntry[];
  customs: string[];
  factions: StoryEntry[];
  mysteries: string[];
  timeline: TimelineEntry[];
  futurePlans: string[];
  aesthetics: string[];
  colorPalette?: string[];
}

type LegacyIslandLoreV1 = Omit<
  IslandLore,
  "schemaVersion" | "handbookHeader" | "officials" | "villagerOverview"
> & {
  schemaVersion: 1;
};

type LegacyIslandLoreV2 = Omit<
  IslandLore,
  "schemaVersion" | "handbookHeader"
> & {
  schemaVersion: 2;
};

const storageKey = islandLoreStorageKey;
const loreImageDatabaseName = "cozy-island-studio-island-lore-image";
const loreImageObjectStoreName = "images";
const loreImageId = "island-image";
const supportedLoreImageTypes = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const landmarkFields: { id: LandmarkId; label: string; example: string }[] = [
  {
    id: "residentServices",
    label: "Resident Services",
    example:
      "The administrative heart of the island, where community decisions and celebrations bring everyone together.",
  },
  {
    id: "airport",
    label: "Airport",
    example:
      "The island's gateway to distant lands, welcoming travelers from across the sea.",
  },
  {
    id: "museum",
    label: "Museum",
    example:
      "A monument to discovery, preserving the island's history and natural treasures.",
  },
  {
    id: "hotel",
    label: "Hotel",
    example:
      "A peaceful seaside retreat for travelers and island guests.",
  },
  {
    id: "ableSisters",
    label: "Able Sisters",
    example:
      "A renowned tailoring house where fashion, friendship, and craftsmanship thrive.",
  },
  {
    id: "nooksCranny",
    label: "Nook's Cranny",
    example:
      "The island's busiest shop, supplying everything from furniture to farming tools.",
  },
];

const islandAgeOptions = [
  { value: "newly-settled", label: "Newly settled" },
  { value: "generations-old", label: "Several generations old" },
  { value: "ancient", label: "Ancient civilization" },
  { value: "hidden-kingdom", label: "Hidden kingdom" },
];

const aestheticOptions = [
  "Cottagecore",
  "Fairycore",
  "Tropical paradise",
  "Victorian seaside town",
  "Dark fantasy forest",
  "Medieval kingdom",
  "Coastal fishing village",
  "Academic museum town",
];

type LoreCategoryId = "information" | "characters" | "design";
type LoreView = "home" | LoreCategoryId;

const loreCategories = [
  {
    id: "information",
    title: "Island Information",
    description: "Explore your island's places, history, and community.",
    icon: Map,
  },
  {
    id: "characters",
    title: "Island Characters",
    description: "Meet the people and personalities who bring your island to life.",
    icon: Users,
  },
  {
    id: "design",
    title: "Island Design",
    description: "Gather your plans, aesthetic, colors, and inspiration.",
    icon: Palette,
  },
] as const;

const loreSections: { id: string; label: string; category: LoreCategoryId }[] = [
  { id: "lore-basics", label: "Island basics", category: "information" },
  { id: "lore-geography", label: "Geography", category: "information" },
  { id: "lore-history", label: "History", category: "information" },
  { id: "lore-government", label: "Leadership", category: "characters" },
  { id: "lore-officials", label: "Officials & NPCs", category: "characters" },
  { id: "lore-villagers", label: "Villagers", category: "characters" },
  { id: "lore-businesses", label: "Businesses", category: "information" },
  { id: "lore-culture", label: "Culture", category: "information" },
  { id: "lore-factions", label: "Factions", category: "information" },
  { id: "lore-mysteries", label: "Mysteries", category: "information" },
  { id: "lore-timeline", label: "Timeline", category: "information" },
  { id: "lore-future", label: "Future plans", category: "design" },
  { id: "lore-aesthetic", label: "Aesthetic", category: "design" },
  { id: "lore-inspiration", label: "Palette & inspiration", category: "design" },
];

function createStoryEntry(): StoryEntry {
  return { id: crypto.randomUUID(), name: "", description: "" };
}

function createVillagerEntry(): VillagerEntry {
  return {
    id: crypto.randomUUID(),
    name: "",
    species: "",
    personality: "",
    occupation: "",
    home: "",
    relationships: "",
    history: "",
  };
}

function createBusinessEntry(): BusinessEntry {
  return {
    id: crypto.randomUUID(),
    name: "",
    owner: "",
    description: "",
  };
}

function createTimelineEntry(): TimelineEntry {
  return { id: crypto.randomUUID(), year: "", event: "" };
}

const defaultOfficialGroups: NpcGroup[] = [
  {
    id: "resident-services",
    title: "Resident Services",
    entries: [
      {
        id: "tom-nook",
        name: "Tom Nook",
        role: "Founder, Developer, and Island Steward",
        description:
          "Tom Nook oversees the island's expansion and development. Responsible for public works, housing projects, and infrastructure, he serves as the island's chief investor and long-term planner. While some residents see him as a businessman, others view him as the architect behind the island's prosperity.",
      },
      {
        id: "isabelle",
        name: "Isabelle",
        role: "Community Manager and Public Relations Officer",
        description:
          "Isabelle serves as the voice of the island. She manages community announcements, assists residents with concerns, and helps coordinate celebrations and public events. Her cheerful demeanor and dedication make her the heart of local government.",
      },
    ],
  },
  {
    id: "airport",
    title: "Airport",
    entries: [
      {
        id: "orville",
        name: "Orville",
        role: "Flight Operations Manager",
        description:
          "Orville oversees all incoming and outgoing flights. Responsible for visitor arrivals, travel coordination, and transportation logistics, he ensures the island remains connected to the outside world.",
      },
      {
        id: "wilbur",
        name: "Wilbur",
        role: "Chief Pilot and Explorer",
        description:
          "Wilbur pilots aircraft to neighboring islands and remote destinations. As the island's lead aviator, he transports explorers, gathers supplies, and maintains vital trade routes.",
      },
    ],
  },
  {
    id: "museum",
    title: "Museum",
    entries: [
      {
        id: "blathers",
        name: "Blathers",
        role: "Museum Curator and Historian",
        description:
          "The highly knowledgeable curator of the island museum. Blathers preserves the island's natural history, archaeological findings, and cultural treasures, dedicating his life to education and discovery.",
      },
    ],
  },
  {
    id: "nooks-cranny",
    title: "Nook's Cranny",
    entries: [
      {
        id: "timmy",
        name: "Timmy",
        role: "Shopkeeper and Purchasing Manager",
        description:
          "Timmy helps operate the island's general store, purchasing goods from residents and stocking essential supplies.",
      },
      {
        id: "tommy",
        name: "Tommy",
        role: "Shopkeeper and Inventory Coordinator",
        description:
          "Working alongside his brother, Tommy keeps shelves stocked and assists customers. Together the pair provide the goods necessary for island life.",
      },
    ],
  },
  {
    id: "able-sisters",
    title: "Able Sisters",
    entries: [
      {
        id: "mabel",
        name: "Mabel",
        role: "Fashion Merchant",
        description:
          "The primary representative of the Able Sisters business. Mabel assists customers and introduces new fashions while maintaining the family's legacy of craftsmanship.",
      },
      {
        id: "sable",
        name: "Sable",
        role: "Master Seamstress",
        description:
          "The quiet but gifted designer behind many of the shop's creations. Sable spends her days sewing custom designs and preserving traditional tailoring techniques.",
      },
      {
        id: "label",
        name: "Label",
        role: "Traveling Fashion Critic and Designer",
        description:
          "A renowned fashion expert who periodically visits the island to evaluate styles, inspire trends, and test residents' sense of fashion.",
      },
    ],
  },
  {
    id: "harbor-visitors",
    title: "Harbor Visitors & Traveling Merchants",
    entries: [
      {
        id: "kappn",
        name: "Kapp'n",
        role: "Ferryman and Sailor",
        description:
          "Kapp'n transports residents by boat to distant islands. His extensive knowledge of the sea and old island legends makes him one of the community's most experienced travelers.",
      },
      {
        id: "redd",
        name: "Redd",
        role: "Art Dealer and Merchant",
        description:
          "An elusive trader who arrives with paintings, sculptures, and curiosities from distant lands. While his merchandise is often valuable, residents remain cautious when dealing with him.",
      },
      {
        id: "leif",
        name: "Leif",
        role: "Botanist and Horticulturist",
        description:
          "The island's gardening expert. Leif supplies flowers, shrubs, and agricultural knowledge while helping maintain the island's natural beauty.",
      },
      {
        id: "kicks",
        name: "Kicks",
        role: "Traveling Cobbler",
        description:
          "A merchant who specializes in shoes, bags, and practical accessories, bringing fashions from beyond the island's shores.",
      },
      {
        id: "saharah",
        name: "Saharah",
        role: "Carpet & Textile Merchant",
        description:
          "A wandering trader known for collecting rare rugs, wallpapers, and floor coverings from around the world.",
      },
    ],
  },
  {
    id: "community-visitors",
    title: "Community Visitors",
    entries: [
      {
        id: "kk-slider",
        name: "K.K. Slider",
        role: "Traveling Musician",
        description:
          "The island's most celebrated performer. His concerts bring residents together and have become one of the island's most beloved traditions.",
      },
      {
        id: "celeste",
        name: "Celeste",
        role: "Astronomer and Researcher",
        description:
          "A scholar of the stars who visits during meteor showers. Celeste shares knowledge of constellations, astronomy, and celestial phenomena.",
      },
      {
        id: "gulliver",
        name: "Gulliver",
        role: "Shipwrecked Sailor",
        description:
          "An adventurer famous for finding himself stranded on distant shores. His travels provide the island with stories, artifacts, and treasures from around the globe.",
      },
      {
        id: "wisp",
        name: "Wisp",
        role: "Wandering Spirit",
        description:
          "A mysterious ghost said to appear at night. Some believe Wisp is merely a playful spirit, while others think he is connected to the island's oldest legends.",
      },
    ],
  },
  {
    id: "seasonal-officials",
    title: "Seasonal & Special Event Officials",
    entries: [
      { id: "jingle", name: "Jingle", role: "Winter Festival Coordinator", description: "" },
      { id: "jack", name: "Jack", role: "Harvest Festival Spirit", description: "" },
      { id: "franklin", name: "Franklin", role: "Harvest Banquet Chef", description: "" },
      {
        id: "zipper-t-bunny",
        name: "Zipper T. Bunny",
        role: "Spring Celebration Host",
        description: "",
      },
      {
        id: "pave",
        name: "Pavé",
        role: "Festival Entertainment Director",
        description: "",
      },
      {
        id: "daisy-mae",
        name: "Daisy Mae",
        role: "Agricultural Commodities Vendor",
        description: "",
      },
    ],
  },
];

function createDefaultOfficialGroups(): NpcGroup[] {
  return defaultOfficialGroups.map((group) => ({
    ...group,
    entries: group.entries.map((entry) => ({ ...entry })),
  }));
}

function createDefaultVillagerOverview(): VillagerOverview {
  return {
    role: "Citizens of the Island",
    description:
      "Villagers form the backbone of island society. Each resident contributes their own talents, interests, and traditions to the community. Whether they serve as gardeners, artists, bakers, fishermen, teachers, or storytellers, their lives and relationships shape the island's unique identity.",
  };
}

function getDefaultHandbookTitle(islandName: string) {
  return `${islandName.trim() || "Your Island"}: its story, still unfolding`;
}

function createDefaultHandbookHeader(islandName: string): HandbookHeader {
  return {
    label: "ISLAND HANDBOOK",
    title: getDefaultHandbookTitle(islandName),
    description:
      "Give the island a past, a community, and a future. Your lore autosaves on this device and stays shared across your layout versions; its island name is separate from saved layout names.",
  };
}

function createDefaultLore(islandName: string): IslandLore {
  return {
    schemaVersion: 3,
    handbookHeader: createDefaultHandbookHeader(islandName),
    islandName,
    nameOrigin: "",
    motto: "",
    foundingStory: "",
    regions: [],
    landmarks: {
      residentServices: landmarkFields[0].example,
      airport: landmarkFields[1].example,
      museum: landmarkFields[2].example,
      hotel: landmarkFields[3].example,
      ableSisters: landmarkFields[4].example,
      nooksCranny: landmarkFields[5].example,
    },
    islandAge: "newly-settled",
    historicalEvents: [],
    localLegends: [],
    representative: "",
    formerLeaders: [],
    councilMembers: [],
    officials: createDefaultOfficialGroups(),
    villagerOverview: createDefaultVillagerOverview(),
    villagers: [],
    businesses: [],
    festivals: [],
    customs: [],
    factions: [],
    mysteries: [],
    timeline: [],
    futurePlans: [],
    aesthetics: [],
    colorPalette: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isStoryEntryArray(value: unknown): value is StoryEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.description === "string",
    )
  );
}

function isVillagerArray(value: unknown): value is VillagerEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.species === "string" &&
        typeof item.personality === "string" &&
        typeof item.occupation === "string" &&
        typeof item.home === "string" &&
        typeof item.relationships === "string" &&
        typeof item.history === "string",
    )
  );
}

function isBusinessArray(value: unknown): value is BusinessEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.owner === "string" &&
        typeof item.description === "string",
    )
  );
}

function isTimelineArray(value: unknown): value is TimelineEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.year === "string" &&
        typeof item.event === "string",
    )
  );
}

function hasIslandLoreFields(value: Record<string, unknown>): boolean {
  const landmarks = value.landmarks;
  if (!isRecord(landmarks)) return false;

  return (
    typeof value.islandName === "string" &&
    typeof value.nameOrigin === "string" &&
    typeof value.motto === "string" &&
    typeof value.foundingStory === "string" &&
    isStoryEntryArray(value.regions) &&
    landmarkFields.every(({ id }) => typeof landmarks[id] === "string") &&
    typeof value.islandAge === "string" &&
    isStoryEntryArray(value.historicalEvents) &&
    isStringArray(value.localLegends) &&
    typeof value.representative === "string" &&
    isStringArray(value.formerLeaders) &&
    isStringArray(value.councilMembers) &&
    isVillagerArray(value.villagers) &&
    isBusinessArray(value.businesses) &&
    isStoryEntryArray(value.festivals) &&
    isStringArray(value.customs) &&
    isStoryEntryArray(value.factions) &&
    isStringArray(value.mysteries) &&
    isTimelineArray(value.timeline) &&
    isStringArray(value.futurePlans) &&
    isStringArray(value.aesthetics) &&
    (value.colorPalette === undefined ||
      (Array.isArray(value.colorPalette) &&
        value.colorPalette.every(
          (color) => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color),
        )))
  );
}

function isNpcEntryArray(value: unknown): value is NpcEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.role === "string" &&
        typeof item.description === "string",
    )
  );
}

function isNpcGroupArray(value: unknown): value is NpcGroup[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isRecord(item) &&
        defaultOfficialGroups.some((group) => group.id === item.id) &&
        typeof item.title === "string" &&
        isNpcEntryArray(item.entries),
    )
  );
}

function isVillagerOverview(value: unknown): value is VillagerOverview {
  return (
    isRecord(value) &&
    typeof value.role === "string" &&
    typeof value.description === "string"
  );
}

function isHandbookHeader(value: unknown): value is HandbookHeader {
  return (
    isRecord(value) &&
    typeof value.label === "string" &&
    typeof value.title === "string" &&
    typeof value.description === "string"
  );
}

function isIslandLore(value: unknown): value is IslandLore {
  return (
    isRecord(value) &&
    value.schemaVersion === 3 &&
    isHandbookHeader(value.handbookHeader) &&
    hasIslandLoreFields(value) &&
    isNpcGroupArray(value.officials) &&
    isVillagerOverview(value.villagerOverview)
  );
}

function isLegacyIslandLoreV1(value: unknown): value is LegacyIslandLoreV1 {
  return (
    isRecord(value) &&
    value.schemaVersion === 1 &&
    hasIslandLoreFields(value)
  );
}

function isLegacyIslandLoreV2(value: unknown): value is LegacyIslandLoreV2 {
  return (
    isRecord(value) &&
    value.schemaVersion === 2 &&
    hasIslandLoreFields(value) &&
    isNpcGroupArray(value.officials) &&
    isVillagerOverview(value.villagerOverview)
  );
}

function upgradeLegacyIslandLore(
  legacy: LegacyIslandLoreV1 | LegacyIslandLoreV2,
): IslandLore {
  if (legacy.schemaVersion === 1) {
    return {
      ...legacy,
      schemaVersion: 3,
      handbookHeader: createDefaultHandbookHeader(legacy.islandName),
      officials: createDefaultOfficialGroups(),
      villagerOverview: createDefaultVillagerOverview(),
    };
  }

  return {
    ...legacy,
    schemaVersion: 3,
    handbookHeader: createDefaultHandbookHeader(legacy.islandName),
  };
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function openLoreImageDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const request = window.indexedDB.open(scopedName(loreImageDatabaseName), 1);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(loreImageObjectStoreName)) {
        database.createObjectStore(loreImageObjectStoreName, { keyPath: "id" });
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
        request.error ?? new Error("The island image database could not be opened."),
      );
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      reject(
        new Error(
          "The island image database is busy in another tab. Close that tab and try again.",
        ),
      );
    };
  });
}

function readLoreImage(database: IDBDatabase, imageId: string): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(
      loreImageObjectStoreName,
      "readonly",
    );
    const request = transaction
      .objectStore(loreImageObjectStoreName)
      .get(imageId);

    request.onsuccess = () => {
      const record: unknown = request.result;
      if (record === undefined) {
        resolve(null);
      } else if (
        isRecord(record) &&
        record.id === imageId &&
        record.image instanceof Blob &&
        (record.image.type === "" || supportedLoreImageTypes.has(record.image.type))
      ) {
        resolve(record.image);
      } else {
        reject(new Error("The saved island image has an invalid format."));
      }
    };
    request.onerror = () => {
      reject(request.error ?? new Error("The island image could not be read."));
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("The island image read was interrupted."),
      );
    };
  });
}

function saveLoreImage(
  database: IDBDatabase,
  imageId: string,
  image: Blob,
): Promise<void> {
  return new Promise((resolve, reject) => {
    beginStudioChange("island_lore");
    const transaction = database.transaction(
      loreImageObjectStoreName,
      "readwrite",
    );
    transaction.objectStore(loreImageObjectStoreName).put({
      id: imageId,
      image,
    });
    transaction.oncomplete = () => {
      finishStudioChange("island_lore");
      resolve();
    };
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("The island image could not be saved."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("The island image save was interrupted."),
      );
    };
  });
}

function deleteLoreImage(database: IDBDatabase, imageId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    beginStudioChange("island_lore");
    const transaction = database.transaction(
      loreImageObjectStoreName,
      "readwrite",
    );
    transaction.objectStore(loreImageObjectStoreName).delete(imageId);
    transaction.oncomplete = () => {
      finishStudioChange("island_lore");
      resolve();
    };
    transaction.onerror = () => {
      reject(
        transaction.error ?? new Error("The island image could not be removed."),
      );
    };
    transaction.onabort = () => {
      reject(
        transaction.error ?? new Error("The island image removal was interrupted."),
      );
    };
  });
}

function isSupportedLoreImage(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return file.type
    ? supportedLoreImageTypes.has(file.type)
    : ["gif", "jpeg", "jpg", "png", "webp"].includes(extension);
}

function loadIslandLore(islandName: string): {
  lore: IslandLore;
  error: string | null;
  isSaved: boolean;
} {
  let serialized: string | null;
  try {
    serialized = window.localStorage.getItem(scopedName(storageKey));
  } catch (error) {
    return {
      lore: createDefaultLore(islandName),
      error: `Island lore could not be loaded: ${getErrorMessage(error, "device storage is unavailable.")}`,
      isSaved: false,
    };
  }

  if (serialized === null) {
    return { lore: createDefaultLore(islandName), error: null, isSaved: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized) as unknown;
  } catch (error) {
    return {
      lore: createDefaultLore(islandName),
      error: `Saved island lore could not be read: ${getErrorMessage(error, "the data is malformed.")}`,
      isSaved: false,
    };
  }

  if (isLegacyIslandLoreV1(parsed) || isLegacyIslandLoreV2(parsed)) {
    const upgradedLore = upgradeLegacyIslandLore(parsed);
    try {
      writeStudioValue("island_lore", JSON.stringify(upgradedLore));
    } catch (error) {
      return {
        lore: upgradedLore,
        error: `Saved island lore was loaded but could not be upgraded: ${getErrorMessage(error, "device storage is unavailable.")}`,
        isSaved: false,
      };
    }
    return { lore: upgradedLore, error: null, isSaved: true };
  }

  if (!isIslandLore(parsed)) {
    return {
      lore: createDefaultLore(islandName),
      error:
        "Saved island lore has an invalid format. Edit a field to save a fresh copy.",
      isSaved: false,
    };
  }

  return { lore: parsed, error: null, isSaved: true };
}

function LoreField({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
}) {
  const fieldId = useId();

  return (
    <label className={`lore-field${multiline ? " lore-field-multiline" : ""}`}>
      <span>{label}</span>
      {multiline ? (
        <textarea
          id={fieldId}
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          id={fieldId}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </label>
  );
}

function LoreImageField({
  imageId = loreImageId,
  label = "Island image",
  emptyLabel = "Add one island image",
  onBusyChange,
  disabled = false,
}: {
  imageId?: string;
  label?: string;
  emptyLabel?: string;
  onBusyChange?: (isBusy: boolean) => void;
  disabled?: boolean;
}) {
  const inputId = useId();
  const [image, setImage] = useState<Blob | null>(null);
  const [imagePreview, setImagePreview] = useState<{
    image: Blob;
    url: string;
  } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let database: IDBDatabase | null = null;

    void (async () => {
      try {
        database = await openLoreImageDatabase();
        const savedImage = await readLoreImage(database, imageId);
        if (isMounted) setImage(savedImage);
      } catch (error) {
        if (isMounted) {
          setImageError(
            `Image could not be loaded: ${getErrorMessage(error, "device storage is unavailable.")}`,
          );
        }
      } finally {
        database?.close();
        if (isMounted) {
          setIsLoading(false);
          onBusyChange?.(false);
        }
      }
    })();

    return () => {
      isMounted = false;
      database?.close();
    };
  }, [imageId, onBusyChange]);

  useEffect(() => {
    if (!image) return;

    const url = URL.createObjectURL(image);
    const frame = window.requestAnimationFrame(() =>
      setImagePreview({ image, url }),
    );
    return () => {
      window.cancelAnimationFrame(frame);
      URL.revokeObjectURL(url);
    };
  }, [image]);

  const imageUrl =
    imagePreview?.image === image ? imagePreview.url : null;

  const handleImageChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!isSupportedLoreImage(file)) {
      setImageError("Choose a GIF, JPG, PNG, or WebP image.");
      return;
    }

    onBusyChange?.(true);
    setIsSaving(true);
    let database: IDBDatabase | null = null;
    try {
      database = await openLoreImageDatabase();
      await saveLoreImage(database, imageId, file);
      setImage(file);
      setImageError(null);
    } catch (error) {
      setImageError(
        `${label} could not be saved: ${getErrorMessage(error, "device storage is unavailable.")}`,
      );
    } finally {
      database?.close();
      setIsSaving(false);
      onBusyChange?.(false);
    }
  };

  const handleImageRemove = async () => {
    onBusyChange?.(true);
    setIsSaving(true);
    let database: IDBDatabase | null = null;
    try {
      database = await openLoreImageDatabase();
      await deleteLoreImage(database, imageId);
      setImage(null);
      setImageError(null);
    } catch (error) {
      setImageError(
        `${label} could not be removed: ${getErrorMessage(error, "device storage is unavailable.")}`,
      );
    } finally {
      database?.close();
      setIsSaving(false);
      onBusyChange?.(false);
    }
  };

  return (
    <div className="lore-image-field" aria-busy={isLoading || isSaving}>
      <span className="lore-image-label">{label}</span>
      <input
        id={inputId}
        className="lore-image-input"
        type="file"
        accept="image/gif,image/jpeg,image/png,image/webp"
        aria-label={`Choose ${label.toLowerCase()}`}
        onChange={(event) => void handleImageChange(event)}
        disabled={disabled || isLoading || isSaving}
      />
      {imageUrl ? (
        <div className="lore-image-content">
          <img className="lore-image-preview" src={imageUrl} alt={label} />
          <div className="lore-image-actions">
            <label className="lore-image-picker" htmlFor={inputId}>
              Replace image
            </label>
            <button
              className="lore-image-remove"
              type="button"
              aria-label={`Remove ${label.toLowerCase()}`}
              onClick={() => void handleImageRemove()}
              disabled={disabled || isLoading || isSaving}
            >
              <Trash2 size={14} />
              Remove
            </button>
          </div>
        </div>
      ) : (
        <label className="lore-image-picker lore-image-empty" htmlFor={inputId}>
          <ImagePlus size={19} />
          <span>
            {isLoading
              ? "Loading saved image..."
              : isSaving
                ? "Saving image..."
                : emptyLabel}
          </span>
          {!isLoading && !isSaving && (
            <small>GIF, JPG, PNG, or WebP</small>
          )}
        </label>
      )}
      {imageError && (
        <p className="lore-image-error" role="alert">
          {imageError}
        </p>
      )}
    </div>
  );
}

function LoreSection({
  id,
  number,
  title,
  description,
  wide = false,
  visible = true,
  children,
}: {
  id: string;
  number: string;
  title: string;
  description: string;
  wide?: boolean;
  visible?: boolean;
  children: ReactNode;
}) {
  if (!visible) return null;

  return (
    <section
      id={id}
      className={`lore-card${wide ? " lore-card-wide" : ""}`}
      aria-labelledby={`${id}-title`}
    >
      <div className="lore-card-heading">
        <span className="lore-section-number">{number}</span>
        <div>
          <h2 id={`${id}-title`}>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function StringListEditor({
  title,
  items,
  onChange,
  placeholder,
  emptyMessage,
  multiline = false,
}: {
  title: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder: string;
  emptyMessage: string;
  multiline?: boolean;
}) {
  const addItem = () => onChange([...items, ""]);

  return (
    <div className="lore-list-editor">
      <div className="lore-editor-heading">
        <strong>{title}</strong>
        <button
          className="lore-add-button"
          type="button"
          onClick={addItem}
        >
          <Plus size={14} />
          Add
        </button>
      </div>
      {items.length === 0 ? (
        <p className="lore-empty-hint">{emptyMessage}</p>
      ) : (
        <div className="lore-simple-list">
          {items.map((item, index) => (
            <div className="lore-list-row" key={`${title}-${index}`}>
              {multiline ? (
                <textarea
                  aria-label={`${title} ${index + 1}`}
                  rows={2}
                  value={item}
                  placeholder={placeholder}
                  onChange={(event) =>
                    onChange(
                      items.map((current, currentIndex) =>
                        currentIndex === index
                          ? event.target.value
                          : current,
                      ),
                    )
                  }
                />
              ) : (
                <input
                  aria-label={`${title} ${index + 1}`}
                  value={item}
                  placeholder={placeholder}
                  onChange={(event) =>
                    onChange(
                      items.map((current, currentIndex) =>
                        currentIndex === index
                          ? event.target.value
                          : current,
                      ),
                    )
                  }
                />
              )}
              <button
                type="button"
                className="lore-remove-button"
                aria-label={`Remove ${title} ${index + 1}`}
                onClick={() =>
                  onChange(items.filter((_, currentIndex) => currentIndex !== index))
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StoryEntryEditor({
  title,
  entries,
  onChange,
  namePlaceholder,
  descriptionPlaceholder,
  emptyMessage,
}: {
  title: string;
  entries: StoryEntry[];
  onChange: (entries: StoryEntry[]) => void;
  namePlaceholder: string;
  descriptionPlaceholder: string;
  emptyMessage: string;
}) {
  return (
    <div className="lore-list-editor">
      <div className="lore-editor-heading">
        <strong>{title}</strong>
        <button
          className="lore-add-button"
          type="button"
          onClick={() => onChange([...entries, createStoryEntry()])}
        >
          <Plus size={14} />
          Add
        </button>
      </div>
      {entries.length === 0 ? (
        <p className="lore-empty-hint">{emptyMessage}</p>
      ) : (
        <div className="lore-entry-grid">
          {entries.map((entry, index) => (
            <article className="lore-entry-card" key={entry.id}>
              <div className="lore-entry-card-heading">
                <span>
                  {entry.name.trim() || `${title.replace(/s$/, "")} ${index + 1}`}
                </span>
                <button
                  type="button"
                  className="lore-remove-button"
                  aria-label={`Remove ${title} ${index + 1}`}
                  onClick={() =>
                    onChange(entries.filter((current) => current.id !== entry.id))
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <LoreField
                label="Name"
                value={entry.name}
                placeholder={namePlaceholder}
                onChange={(name) =>
                  onChange(
                    entries.map((current) =>
                      current.id === entry.id ? { ...current, name } : current,
                    ),
                  )
                }
              />
              <LoreField
                label="Description"
                value={entry.description}
                placeholder={descriptionPlaceholder}
                multiline
                rows={3}
                onChange={(description) =>
                  onChange(
                    entries.map((current) =>
                      current.id === entry.id
                        ? { ...current, description }
                        : current,
                    ),
                  )
                }
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function OfficialRegistry({
  groups,
  onChange,
}: {
  groups: NpcGroup[];
  onChange: (groups: NpcGroup[]) => void;
}) {
  const updateOfficial = (
    groupId: NpcGroupId,
    officialId: string,
    changes: Partial<NpcEntry>,
  ) => {
    onChange(
      groups.map((group) =>
        group.id === groupId
          ? {
              ...group,
              entries: group.entries.map((entry) =>
                entry.id === officialId ? { ...entry, ...changes } : entry,
              ),
            }
          : group,
      ),
    );
  };

  return (
    <div className="lore-official-groups">
      {groups.map((group) => (
        <section
          className="lore-subsection"
          key={group.id}
          aria-label={group.title}
        >
          <div className="lore-editor-heading">
            <strong>{group.title}</strong>
            <button
              className="lore-add-button"
              type="button"
              aria-label={`Add person to ${group.title}`}
              onClick={() =>
                onChange(
                  groups.map((current) =>
                    current.id === group.id
                      ? {
                          ...current,
                          entries: [
                            ...current.entries,
                            {
                              id: crypto.randomUUID(),
                              name: "",
                              role: "",
                              description: "",
                            },
                          ],
                        }
                      : current,
                  ),
                )
              }
            >
              <Plus size={14} />
              Add person
            </button>
          </div>
          {group.entries.length === 0 ? (
            <p className="lore-empty-hint">
              No officials listed here. Add a person to include one.
            </p>
          ) : (
            <div className="lore-entry-grid">
              {group.entries.map((official, index) => (
                <article className="lore-entry-card" key={official.id}>
                  <div className="lore-entry-card-heading">
                    <span>
                      {official.name.trim() ||
                        `${group.title} official ${index + 1}`}
                    </span>
                    <button
                      className="lore-remove-button"
                      type="button"
                      aria-label={`Remove ${official.name || `person ${index + 1}`} from ${group.title}`}
                      onClick={() =>
                        onChange(
                          groups.map((current) =>
                            current.id === group.id
                              ? {
                                  ...current,
                                  entries: current.entries.filter(
                                    (entry) => entry.id !== official.id,
                                  ),
                                }
                              : current,
                          ),
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <LoreField
                    label="Name"
                    value={official.name}
                    placeholder="Character name"
                    onChange={(name) =>
                      updateOfficial(group.id, official.id, { name })
                    }
                  />
                  <LoreField
                    label="Role"
                    value={official.role}
                    placeholder="Role or contribution"
                    onChange={(role) =>
                      updateOfficial(group.id, official.id, { role })
                    }
                  />
                  <LoreField
                    label="Lore description"
                    value={official.description}
                    placeholder="Add a short description, if you wish."
                    multiline
                    rows={4}
                    onChange={(description) =>
                      updateOfficial(group.id, official.id, { description })
                    }
                  />
                </article>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function VillagerCard({
  villager,
  index,
  onRemove,
  onImageCleanupError,
  canSaveImages,
  children,
}: {
  villager: VillagerEntry;
  index: number;
  onRemove: () => boolean;
  onImageCleanupError: (message: string) => void;
  canSaveImages: boolean;
  children: ReactNode;
}) {
  const [isImageBusy, setIsImageBusy] = useState(true);

  const removeVillager = () => {
    if (!onRemove()) return;

    void (async () => {
      let database: IDBDatabase | null = null;
      try {
        database = await openLoreImageDatabase();
        await deleteLoreImage(database, `villager-${villager.id}`);
      } catch (error) {
        onImageCleanupError(
          `The resident was removed, but their saved image could not be removed: ${getErrorMessage(error, "device storage is unavailable.")}`,
        );
      } finally {
        database?.close();
      }
    })();
  };

  return (
    <article className="lore-entry-card">
      <div className="lore-entry-card-heading">
        <span>{villager.name.trim() || `Resident ${index + 1}`}</span>
        <button
          type="button"
          className="lore-remove-button"
          aria-label={`Remove resident ${index + 1}`}
          onClick={removeVillager}
          disabled={isImageBusy}
        >
          <Trash2 size={14} />
        </button>
      </div>
      <LoreImageField
        imageId={`villager-${villager.id}`}
        label={`Image for ${villager.name.trim() || `resident ${index + 1}`}`}
        emptyLabel="Add a villager image"
        onBusyChange={setIsImageBusy}
        disabled={!canSaveImages}
      />
      {!canSaveImages && (
        <p className="lore-image-error">
          Villager images are unavailable while island lore cannot be saved.
        </p>
      )}
      {children}
    </article>
  );
}

function VillagerRegistry({
  villagers,
  onChange,
  onImageCleanupError,
  canSaveImages,
}: {
  villagers: VillagerEntry[];
  onChange: (villagers: VillagerEntry[]) => boolean;
  onImageCleanupError: (message: string) => void;
  canSaveImages: boolean;
}) {
  return (
    <div className="lore-list-editor">
      <div className="lore-editor-heading">
        <strong>Residents</strong>
        <button
          className="lore-add-button"
          type="button"
          onClick={() => onChange([...villagers, createVillagerEntry()])}
        >
          <Plus size={14} />
          Add villager
        </button>
      </div>
      {villagers.length === 0 ? (
        <p className="lore-empty-hint">
          Add a resident to record their role, home, relationships, and history.
        </p>
      ) : (
        <div className="lore-entry-grid">
          {villagers.map((villager, index) => (
            <VillagerCard
              key={villager.id}
              villager={villager}
              index={index}
              onRemove={() =>
                onChange(
                  villagers.filter((current) => current.id !== villager.id),
                )
              }
              onImageCleanupError={onImageCleanupError}
              canSaveImages={canSaveImages}
            >
              <div className="lore-form-grid">
                <LoreField
                  label="Name"
                  value={villager.name}
                  placeholder="Maple"
                  onChange={(name) =>
                    onChange(
                      villagers.map((current) =>
                        current.id === villager.id
                          ? { ...current, name }
                          : current,
                      ),
                    )
                  }
                />
                <LoreField
                  label="Species"
                  value={villager.species}
                  placeholder="Bear cub"
                  onChange={(species) =>
                    onChange(
                      villagers.map((current) =>
                        current.id === villager.id
                          ? { ...current, species }
                          : current,
                      ),
                    )
                  }
                />
                <LoreField
                  label="Personality"
                  value={villager.personality}
                  placeholder="Normal"
                  onChange={(personality) =>
                    onChange(
                      villagers.map((current) =>
                        current.id === villager.id
                          ? { ...current, personality }
                          : current,
                      ),
                    )
                  }
                />
                <LoreField
                  label="Occupation / role"
                  value={villager.occupation}
                  placeholder="Village baker"
                  onChange={(occupation) =>
                    onChange(
                      villagers.map((current) =>
                        current.id === villager.id
                          ? { ...current, occupation }
                          : current,
                      ),
                    )
                  }
                />
                <LoreField
                  label="Home description"
                  value={villager.home}
                  placeholder="A cozy cottage beside the orchard."
                  multiline
                  onChange={(home) =>
                    onChange(
                      villagers.map((current) =>
                        current.id === villager.id
                          ? { ...current, home }
                          : current,
                      ),
                    )
                  }
                />
                <LoreField
                  label="Relationships"
                  value={villager.relationships}
                  placeholder="Best friends with Molly and Goldie."
                  multiline
                  onChange={(relationships) =>
                    onChange(
                      villagers.map((current) =>
                        current.id === villager.id
                          ? { ...current, relationships }
                          : current,
                      ),
                    )
                  }
                />
                <LoreField
                  label="Personal history"
                  value={villager.history}
                  placeholder="What brought them to the island?"
                  multiline
                  onChange={(history) =>
                    onChange(
                      villagers.map((current) =>
                        current.id === villager.id
                          ? { ...current, history }
                          : current,
                      ),
                    )
                  }
                />
              </div>
            </VillagerCard>
          ))}
        </div>
      )}
    </div>
  );
}

function BusinessRegistry({
  businesses,
  onChange,
}: {
  businesses: BusinessEntry[];
  onChange: (businesses: BusinessEntry[]) => void;
}) {
  return (
    <div className="lore-list-editor">
      <div className="lore-editor-heading">
        <strong>Businesses and services</strong>
        <button
          className="lore-add-button"
          type="button"
          onClick={() => onChange([...businesses, createBusinessEntry()])}
        >
          <Plus size={14} />
          Add business
        </button>
      </div>
      {businesses.length === 0 ? (
        <p className="lore-empty-hint">
          Give each shop or service an owner and a place in island life.
        </p>
      ) : (
        <div className="lore-entry-grid">
          {businesses.map((business, index) => (
            <article className="lore-entry-card" key={business.id}>
              <div className="lore-entry-card-heading">
                <span>{business.name.trim() || `Business ${index + 1}`}</span>
                <button
                  type="button"
                  className="lore-remove-button"
                  aria-label={`Remove business ${index + 1}`}
                  onClick={() =>
                    onChange(
                      businesses.filter((current) => current.id !== business.id),
                    )
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <LoreField
                label="Business name"
                value={business.name}
                placeholder="Nook's Cranny"
                onChange={(name) =>
                  onChange(
                    businesses.map((current) =>
                      current.id === business.id ? { ...current, name } : current,
                    ),
                  )
                }
              />
              <LoreField
                label="Owner"
                value={business.owner}
                placeholder="Tom Nook"
                onChange={(owner) =>
                  onChange(
                    businesses.map((current) =>
                      current.id === business.id
                        ? { ...current, owner }
                        : current,
                    ),
                  )
                }
              />
              <LoreField
                label="Description"
                value={business.description}
                placeholder="What makes it special to the community?"
                multiline
                onChange={(description) =>
                  onChange(
                    businesses.map((current) =>
                      current.id === business.id
                        ? { ...current, description }
                        : current,
                    ),
                  )
                }
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function TimelineEditor({
  events,
  onChange,
}: {
  events: TimelineEntry[];
  onChange: (events: TimelineEntry[]) => void;
}) {
  return (
    <div className="lore-list-editor">
      <div className="lore-editor-heading">
        <strong>Island timeline</strong>
        <button
          className="lore-add-button"
          type="button"
          onClick={() => onChange([...events, createTimelineEntry()])}
        >
          <Plus size={14} />
          Add event
        </button>
      </div>
      {events.length === 0 ? (
        <p className="lore-empty-hint">
          Begin with the founding voyage and carry the story to the present day.
        </p>
      ) : (
        <div className="lore-entry-grid">
          {events.map((event, index) => (
            <article className="lore-entry-card lore-timeline-entry" key={event.id}>
              <div className="lore-entry-card-heading">
                <span>{event.year.trim() || `Moment ${index + 1}`}</span>
                <button
                  type="button"
                  className="lore-remove-button"
                  aria-label={`Remove timeline event ${index + 1}`}
                  onClick={() =>
                    onChange(events.filter((current) => current.id !== event.id))
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <LoreField
                label="Year / era"
                value={event.year}
                placeholder="Year 1"
                onChange={(year) =>
                  onChange(
                    events.map((current) =>
                      current.id === event.id ? { ...current, year } : current,
                    ),
                  )
                }
              />
              <LoreField
                label="Event"
                value={event.event}
                placeholder="The island is discovered."
                multiline
                onChange={(description) =>
                  onChange(
                    events.map((current) =>
                      current.id === event.id
                        ? { ...current, event: description }
                        : current,
                    ),
                  )
                }
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function IslandLorePage({
  islandName,
}: {
  islandName: string;
}) {
  const [initialState] = useState(() => loadIslandLore(islandName));
  const [lore, setLore] = useState(initialState.lore);
  const [storageError, setStorageError] = useState(initialState.error);
  const [villagerImageCleanupError, setVillagerImageCleanupError] = useState<
    string | null
  >(null);
  const [isSaved, setIsSaved] = useState(initialState.isSaved);
  const [isHeaderEditorOpen, setIsHeaderEditorOpen] = useState(false);
  const [view, setView] = useState<LoreView>("home");
  const pageRef = useRef<HTMLDivElement>(null);
  const homeHeadingRef = useRef<HTMLHeadingElement>(null);
  const categoryHeadingRef = useRef<HTMLHeadingElement>(null);
  const hasNavigated = useRef(false);
  const activeCategory = loreCategories.find((category) => category.id === view);

  useEffect(() => {
    if (!hasNavigated.current) return;
    const heading =
      view === "home" ? homeHeadingRef.current : categoryHeadingRef.current;
    heading?.focus({ preventScroll: true });
  }, [view]);

  const updateLore = (changes: Partial<IslandLore>) => {
    const updatedLore = { ...lore, ...changes };
    setLore(updatedLore);
    try {
      writeStudioValue("island_lore", JSON.stringify(updatedLore));
      setStorageError(null);
      setIsSaved(true);
      return true;
    } catch (error) {
      setStorageError(
        `Island lore could not be saved: ${getErrorMessage(error, "device storage is unavailable.")}`,
      );
      return false;
    }
  };

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const navigateTo = (nextView: LoreView) => {
    hasNavigated.current = true;
    setView(nextView);
    pageRef.current?.scrollTo({ top: 0 });
    pageRef.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="island-lore-page" ref={pageRef}>
      <div className="island-lore-content">
        <header className="lore-hero">
          <div className="lore-hero-copy">
            <span className="lore-eyebrow">
              <BookOpen size={15} />
              {lore.handbookHeader.label}
            </span>
            <h1 ref={homeHeadingRef} tabIndex={-1}>
              {lore.handbookHeader.title.trim() || "Your Island"}
            </h1>
            <p>{lore.handbookHeader.description}</p>
            <button
              className="lore-add-button lore-header-customize-button"
              type="button"
              aria-expanded={isHeaderEditorOpen}
              aria-controls="lore-header-editor"
              onClick={() => setIsHeaderEditorOpen((isOpen) => !isOpen)}
            >
              {isHeaderEditorOpen ? "Done customizing" : "Customize header"}
            </button>
            {isHeaderEditorOpen && (
              <div className="lore-header-editor" id="lore-header-editor">
                <LoreField
                  label="Handbook label"
                  value={lore.handbookHeader.label}
                  placeholder="ISLAND HANDBOOK"
                  onChange={(label) =>
                    updateLore({
                      handbookHeader: { ...lore.handbookHeader, label },
                    })
                  }
                />
                <LoreField
                  label="Page title"
                  value={lore.handbookHeader.title}
                  placeholder="Aurelia Island: its story, still unfolding"
                  onChange={(title) =>
                    updateLore({
                      handbookHeader: { ...lore.handbookHeader, title },
                    })
                  }
                />
                <div className="lore-header-editor-description">
                  <LoreField
                    label="Introduction"
                    value={lore.handbookHeader.description}
                    placeholder="Give the island a past, a community, and a future."
                    multiline
                    rows={3}
                    onChange={(description) =>
                      updateLore({
                        handbookHeader: {
                          ...lore.handbookHeader,
                          description,
                        },
                      })
                    }
                  />
                </div>
              </div>
            )}
          </div>
          <div
            className={`lore-save-status${storageError ? " lore-save-status-error" : !isSaved ? " lore-save-status-unsaved" : ""}`}
            role={storageError ? "alert" : "status"}
          >
            <Save size={16} />
            <span>
              {storageError
                ? "Storage needs attention"
                : isSaved
                  ? "Saved on this device"
                  : "Not saved yet"}
            </span>
          </div>
        </header>

        {storageError && <p className="lore-storage-error">{storageError}</p>}
        {villagerImageCleanupError && (
          <p className="lore-storage-error" role="alert">
            {villagerImageCleanupError}
          </p>
        )}

        {view === "home" && (
          <section className="lore-card lore-cover-image" aria-label="Island image">
            <LoreImageField />
          </section>
        )}

        {view === "home" ? (
          <nav className="lore-category-grid" aria-label="Island lore categories">
            {loreCategories.map((category) => {
              const Icon = category.icon;
              return (
                <button
                  key={category.id}
                  type="button"
                  className="lore-category-card"
                  onClick={() => navigateTo(category.id)}
                >
                  <span className="lore-category-icon">
                    <Icon size={20} />
                  </span>
                  <span className="lore-category-copy">
                    <strong>{category.title}</strong>
                    <span>{category.description}</span>
                    <small>
                      {loreSections
                        .filter((section) => section.category === category.id)
                        .map((section) => section.label)
                        .join(" · ")}
                    </small>
                  </span>
                  <ArrowRight className="lore-category-arrow" size={17} />
                </button>
              );
            })}
          </nav>
        ) : activeCategory ? (
          <>
            <div className="lore-category-heading">
              <button
                type="button"
                className="lore-back-button"
                onClick={() => navigateTo("home")}
              >
                <ArrowLeft size={15} />
                Back to Island Lore
              </button>
              <h2 ref={categoryHeadingRef} tabIndex={-1}>
                {activeCategory.title}
              </h2>
              <p>{activeCategory.description}</p>
            </div>
            <nav
              className="lore-section-nav"
              aria-label={`${activeCategory.title} sections`}
            >
              {loreSections
                .filter((section) => section.category === view)
                .map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => scrollToSection(section.id)}
                  >
                    {section.label}
                  </button>
                ))}
            </nav>
          </>
        ) : null}

        <div className="lore-section-grid">
          <LoreSection
            id="lore-basics"
            visible={view === "home" || view === "information"}
            number="01"
            title="Island basics"
            description="Set the island's identity; the handbook title follows its name until you customize it."
            wide
          >
            <div className="lore-form-grid">
              <LoreField
                label="Island name"
                value={lore.islandName}
                placeholder="Rosehaven"
                onChange={(islandName) => {
                  const handbookTitle =
                    lore.handbookHeader.title ===
                    getDefaultHandbookTitle(lore.islandName)
                      ? getDefaultHandbookTitle(islandName)
                      : lore.handbookHeader.title;
                  updateLore({
                    islandName,
                    handbookHeader: {
                      ...lore.handbookHeader,
                      title: handbookTitle,
                    },
                  });
                }}
              />
              <LoreField
                label="Island motto"
                value={lore.motto}
                placeholder="Where every tide tells a story"
                onChange={(motto) => updateLore({ motto })}
              />
              <LoreField
                label="Why was it given this name?"
                value={lore.nameOrigin}
                placeholder="Wild roses bloomed across the cliffs before the first settlers arrived."
                multiline
                rows={3}
                onChange={(nameOrigin) => updateLore({ nameOrigin })}
              />
              <LoreField
                label="Founding story"
                value={lore.foundingStory}
                placeholder="Who discovered the island? What brought the first community here?"
                multiline
                rows={3}
                onChange={(foundingStory) => updateLore({ foundingStory })}
              />
            </div>
          </LoreSection>

          <LoreSection
            id="lore-geography"
            visible={view === "information"}
            number="02"
            title="Geography and landmarks"
            description="Divide the map into places with purpose, memory, and local character."
            wide
          >
            <StoryEntryEditor
              title="Island regions"
              entries={lore.regions}
              onChange={(regions) => updateLore({ regions })}
              namePlaceholder="Ancient Woods"
              descriptionPlaceholder="Describe the district and what happens there."
              emptyMessage="Add districts such as a Market District, Seaside Village, or Artisan Quarter."
            />
            <div className="lore-subsection">
              <div className="lore-subsection-heading">
                <h3>Key landmarks</h3>
                <p>Write down what each familiar place means to your island.</p>
              </div>
              <div className="lore-form-grid">
                {landmarkFields.map((landmark) => (
                  <LoreField
                    key={landmark.id}
                    label={landmark.label}
                    value={lore.landmarks[landmark.id]}
                    placeholder={landmark.example}
                    multiline
                    rows={2}
                    onChange={(description) =>
                      updateLore({
                        landmarks: {
                          ...lore.landmarks,
                          [landmark.id]: description,
                        },
                      })
                    }
                  />
                ))}
              </div>
            </div>
          </LoreSection>

          <LoreSection
            id="lore-history"
            visible={view === "information"}
            number="03"
            title="Island history"
            description="Decide how old the island is, then collect the turning points and stories people still tell."
          >
            <label className="lore-field">
              <span>Age of the island</span>
              <select
                value={lore.islandAge}
                onChange={(event) =>
                  updateLore({ islandAge: event.target.value })
                }
              >
                {islandAgeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <StoryEntryEditor
              title="Major historical events"
              entries={lore.historicalEvents}
              onChange={(historicalEvents) =>
                updateLore({ historicalEvents })
              }
              namePlaceholder="The Founding Voyage"
              descriptionPlaceholder="What happened, and how did it change island life?"
              emptyMessage="Record events such as the Great Storm or the opening of the Museum."
            />
            <StringListEditor
              title="Local legends"
              items={lore.localLegends}
              onChange={(localLegends) => updateLore({ localLegends })}
              placeholder="A sea spirit guides boats safely home."
              emptyMessage="Add a tale that might be true—or might not."
              multiline
            />
          </LoreSection>

          <LoreSection
            id="lore-government"
            visible={view === "characters"}
            number="01"
            title="Government and leadership"
            description="Keep track of the people and groups who guide island life."
          >
            <LoreField
              label="Island representative"
              value={lore.representative}
              placeholder="Who currently leads the island?"
              onChange={(representative) => updateLore({ representative })}
            />
            <StringListEditor
              title="Former leaders and founders"
              items={lore.formerLeaders}
              onChange={(formerLeaders) => updateLore({ formerLeaders })}
              placeholder="Name and a note about their legacy"
              emptyMessage="Record past representatives, founders, or community elders."
            />
            <StringListEditor
              title="Town council"
              items={lore.councilMembers}
              onChange={(councilMembers) => updateLore({ councilMembers })}
              placeholder="Isabelle — community events"
              emptyMessage="Add Isabelle, Tom Nook, village representatives, or elders."
            />
          </LoreSection>

          <LoreSection
            id="lore-officials"
            visible={view === "characters"}
            number="02"
            title="Island Officials & NPC Registry"
            description="Start with the familiar island officials and visitors, then tailor the registry to your island."
            wide
          >
            <OfficialRegistry
              groups={lore.officials}
              onChange={(officials) => updateLore({ officials })}
            />
          </LoreSection>

          <LoreSection
            id="lore-villagers"
            visible={view === "characters"}
            number="03"
            title="Villager registry"
            description="Capture the shared role of island residents and the details of each villager."
            wide
          >
            <div className="lore-subsection">
              <div className="lore-subsection-heading">
                <h3>Villagers as a community</h3>
                <p>
                  A starting point for the ways residents shape island life.
                </p>
              </div>
              <div className="lore-form-grid">
                <LoreField
                  label="Community role"
                  value={lore.villagerOverview.role}
                  placeholder="Citizens of the Island"
                  onChange={(role) =>
                    updateLore({
                      villagerOverview: { ...lore.villagerOverview, role },
                    })
                  }
                />
                <LoreField
                  label="Community lore"
                  value={lore.villagerOverview.description}
                  placeholder="Describe the place villagers have in island life."
                  multiline
                  rows={4}
                  onChange={(description) =>
                    updateLore({
                      villagerOverview: {
                        ...lore.villagerOverview,
                        description,
                      },
                    })
                  }
                />
              </div>
            </div>
            <VillagerRegistry
              villagers={lore.villagers}
              onChange={(villagers) => updateLore({ villagers })}
              onImageCleanupError={setVillagerImageCleanupError}
              canSaveImages={isSaved && !storageError}
            />
          </LoreSection>

          <LoreSection
            id="lore-businesses"
            visible={view === "information"}
            number="04"
            title="Businesses and services"
            description="Record the shops, services, and gathering places that keep the island humming."
          >
            <BusinessRegistry
              businesses={lore.businesses}
              onChange={(businesses) => updateLore({ businesses })}
            />
          </LoreSection>

          <LoreSection
            id="lore-culture"
            visible={view === "information"}
            number="05"
            title="Culture and traditions"
            description="Capture the celebrations and everyday customs that make the island feel like home."
          >
            <StoryEntryEditor
              title="Annual festivals"
              entries={lore.festivals}
              onChange={(festivals) => updateLore({ festivals })}
              namePlaceholder="Blossom Festival"
              descriptionPlaceholder="What does the island celebrate?"
              emptyMessage="Add Founder's Day, Lantern Night, or a celebration of your own."
            />
            <StringListEditor
              title="Common customs"
              items={lore.customs}
              onChange={(customs) => updateLore({ customs })}
              placeholder="Newcomers receive a flower crown."
              emptyMessage="Add the small rituals residents share throughout the year."
              multiline
            />
          </LoreSection>

          <LoreSection
            id="lore-factions"
            visible={view === "information"}
            number="06"
            title="Factions and groups"
            description="Optional clubs and societies add another layer to island life."
          >
            <StoryEntryEditor
              title="Island groups"
              entries={lore.factions}
              onChange={(factions) => updateLore({ factions })}
              namePlaceholder="The Garden Society"
              descriptionPlaceholder="Who belongs, and what does the group do?"
              emptyMessage="Add a Garden Society, Museum Friends Guild, or Seafarer's Association."
            />
          </LoreSection>

          <LoreSection
            id="lore-mysteries"
            visible={view === "information"}
            number="07"
            title="Mysteries and secrets"
            description="Leave a few questions unanswered for residents—and for yourself."
          >
            <StringListEditor
              title="Unsolved mysteries"
              items={lore.mysteries}
              onChange={(mysteries) => updateLore({ mysteries })}
              placeholder="Why do shooting stars gather above the old forest?"
              emptyMessage="Add a secret, strange sighting, or question with no clear answer."
              multiline
            />
          </LoreSection>

          <LoreSection
            id="lore-timeline"
            visible={view === "information"}
            number="08"
            title="Island timeline"
            description="Arrange important moments from the first landing to the present day."
            wide
          >
            <TimelineEditor
              events={lore.timeline}
              onChange={(timeline) => updateLore({ timeline })}
            />
          </LoreSection>

          <LoreSection
            id="lore-future"
            visible={view === "design"}
            number="01"
            title="Future plans"
            description="Write down what the community hopes to build, restore, or become."
          >
            <StringListEditor
              title="Hopes for the future"
              items={lore.futurePlans}
              onChange={(futurePlans) => updateLore({ futurePlans })}
              placeholder="Restore the forgotten ruins near the cliffs."
              emptyMessage="Add a goal for your island's next chapter."
              multiline
            />
          </LoreSection>

          <LoreSection
            id="lore-aesthetic"
            visible={view === "design"}
            number="02"
            title="Island aesthetic"
            description="Choose one or more themes to keep future builds, homes, and stories feeling cohesive."
          >
            <div className="lore-aesthetic-options">
              {aestheticOptions.map((aesthetic) => {
                const isSelected = lore.aesthetics.includes(aesthetic);
                return (
                  <button
                    key={aesthetic}
                    type="button"
                    className={`lore-aesthetic-chip${isSelected ? " is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      updateLore({
                        aesthetics: isSelected
                          ? lore.aesthetics.filter(
                              (current) => current !== aesthetic,
                            )
                          : [...lore.aesthetics, aesthetic],
                      })
                    }
                  >
                    {aesthetic}
                  </button>
                );
              })}
            </div>
          </LoreSection>

          <LoreSection
            id="lore-inspiration"
            visible={view === "design"}
            number="03"
            title="Color palette and inspiration"
            description="Keep your island's colors and visual inspiration together."
            wide
          >
            <div className="lore-editor-heading">
              <strong>Color palette</strong>
              <button
                type="button"
                className="lore-add-button"
                onClick={() =>
                  updateLore({
                    colorPalette: [...(lore.colorPalette ?? []), "#a8b99a"],
                  })
                }
              >
                <Plus size={14} />
                Add color
              </button>
            </div>
            {(lore.colorPalette ?? []).length === 0 ? (
              <p className="lore-empty-hint">
                Add colors to build your island's palette.
              </p>
            ) : (
              <div className="lore-palette">
                {(lore.colorPalette ?? []).map((color, index) => (
                  <div className="lore-palette-color" key={index}>
                    <input
                      type="color"
                      aria-label={`Color ${index + 1}`}
                      value={color}
                      onChange={(event) =>
                        updateLore({
                          colorPalette: (lore.colorPalette ?? []).map(
                            (current, colorIndex) =>
                              colorIndex === index ? event.target.value : current,
                          ),
                        })
                      }
                    />
                    <span>{color.toUpperCase()}</span>
                    <button
                      type="button"
                      className="lore-remove-button"
                      aria-label={`Remove color ${index + 1}`}
                      onClick={() =>
                        updateLore({
                          colorPalette: (lore.colorPalette ?? []).filter(
                            (_, colorIndex) => colorIndex !== index,
                          ),
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="lore-subsection">
              <div className="lore-subsection-heading">
                <h3>Island inspiration</h3>
                <p>Add up to six images for your island mood board.</p>
              </div>
              <div className="lore-inspiration-grid">
                {Array.from({ length: 6 }, (_, index) => (
                  <LoreImageField
                    key={index}
                    imageId={`inspiration-${index + 1}`}
                    label={`Inspiration image ${index + 1}`}
                    emptyLabel="Add image"
                  />
                ))}
              </div>
            </div>
          </LoreSection>
        </div>

        <footer className="lore-footer">
          <BookOpen size={16} />
          <span>
            Your lore is one island-wide story, shared across layout versions
            and saved locally on this device.
          </span>
        </footer>
      </div>
    </div>
  );
}
