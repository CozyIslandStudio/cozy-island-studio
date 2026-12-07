import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  BookOpen,
  Building2,
  Circle,
  ExternalLink,
  FolderOpen,
  Flower2,
  Hotel,
  House,
  Images,
  Landmark,
  Map,
  MessageCircle,
  Mountain,
  MousePointer2,
  Plus,
  RotateCcw,
  Save,
  Scaling,
  Shirt,
  Square,
  Sprout,
  Store,
  Tent,
  TreePine,
  Trash2,
  Undo2,
  Waves,
  X,
} from "lucide-react";
import IslandCanvas from "./Components/IslandCanvas";
import IslandLorePage from "./Components/IslandLorePage";
import IslandScrapbookPage from "./Components/IslandScrapbookPage";
import FarmHandbookPage from "./Components/FarmHandbookPage";
import CommunityCenterPage from "./Components/CommunityCenterPage";
import ProduceTracker from "./Components/ProduceTracker";
import VillagerHouseDesigner from "./Components/VillagerHouseDesigner";
import Feedback from "./Components/Feedback";
import LegalHome from "./Components/LegalPages";
import {
  createEmptyIslandDesign,
  defaultHiddenBeachAngle,
  defaultPeninsulaAngle,
  defaultPeninsulaRotation,
  useIslandStore,
} from "./Store/useIslandStore";
import {
  flowerCatalog,
  getFlowerColors,
  getFlowerSpecies,
} from "./Types/FlowerCatalog";
import type { FlowerColor, FlowerSpecies } from "./Types/FlowerCatalog";
import {
  defaultHouseRemodelingProgress,
  defaultVillagerHouseDesign,
  doorDecorations,
  doorStyles,
  houseColors,
  roofMaterials,
  sidingMaterials,
  villagerHouseShapes,
} from "./Types/VillagerHouseCatalog";
import type { VillagerHouseDesign } from "./Types/VillagerHouseCatalog";
import {
  loadSavedIslandVersions,
  persistSavedIslandVersions,
} from "./Store/islandVersionStorage";
import { readSavedIslandName } from "./Store/islandLoreStorage";
import { readIslandDraft, saveIslandDraft } from "./Store/islandDraftStorage";
import { emptyFarmHandbook, readFarmHandbooks, saveFarmHandbooks } from "./Store/farmHandbookStorage";
import {
  getObjectPlacementLimit,
  objectPlacementLimits,
} from "./Types/IslandObject";
import {
  defaultProduceTracker,
  fruitTreeOptions,
  produceGroups,
} from "./Types/ProduceCatalog";
import type { FruitTreeType, ProduceId } from "./Types/ProduceCatalog";
import type {
  AirportColor,
  BrushShape,
  BuildingType,
  EraserMode,
  IslandDesignSnapshot,
  IslandObjectType,
  IslandTool,
  PathMaterialType,
  RockSize,
  SavedIslandVersion,
  TerrainType,
} from "./Types/IslandObject";
import "./App.css";

const objectToolOptions: {
  id: IslandObjectType;
  label: string;
  toolLabel: string;
  pluralLabel: string;
  Icon: typeof MousePointer2;
  description: string;
}[] = [
  {
    id: "tree",
    label: "Tree",
    toolLabel: "Tree",
    pluralLabel: "Trees",
    Icon: TreePine,
    description: "Place a regular, fruit, or coconut tree",
  },
  {
    id: "flower",
    label: "Flower",
    toolLabel: "Flower",
    pluralLabel: "Flowers",
    Icon: Flower2,
    description: "Place a flower on the island",
  },
  {
    id: "produce",
    label: "Produce",
    toolLabel: "Produce",
    pluralLabel: "Produce items",
    Icon: Sprout,
    description: "Choose crops or forageables to place",
  },
  {
    id: "villager-home",
    label: "Villager Home",
    toolLabel: "Villager Homes",
    pluralLabel: "Villager Homes",
    Icon: House,
    description: "Place a villager home on the island",
  },
  {
    id: "player-home",
    label: "Player Home",
    toolLabel: "Player Home",
    pluralLabel: "Player Homes",
    Icon: House,
    description: "Place your home on the island",
  },
  {
    id: "campsite",
    label: "Campsite",
    toolLabel: "Campsite",
    pluralLabel: "Campsites",
    Icon: Tent,
    description: "Place the campsite on the island",
  },
  {
    id: "dock",
    label: "Dock",
    toolLabel: "Dock",
    pluralLabel: "Docks",
    Icon: Anchor,
    description: "Place, rotate, and resize a dock along the shoreline",
  },
  {
    id: "bridge",
    label: "Bridge",
    toolLabel: "Bridge",
    pluralLabel: "Bridges",
    Icon: Building2,
    description: "Place a wooden bridge across a river",
  },
  {
    id: "incline",
    label: "Incline",
    toolLabel: "Incline",
    pluralLabel: "Inclines",
    Icon: Mountain,
    description: "Place a stone staircase across a cliff edge",
  },
  {
    id: "rock",
    label: "Rock",
    toolLabel: "Rock",
    pluralLabel: "Rocks",
    Icon: Mountain,
    description: "Choose small or large rocks to place on the island",
  },
];

const airportColorOptions: { id: AirportColor; label: string }[] = [
  { id: "yellow", label: "Yellow" },
  { id: "blue", label: "Blue" },
  { id: "green", label: "Green" },
  { id: "orange", label: "Orange" },
];

const buildingTools: {
  id: BuildingType;
  label: string;
  toolLabel: string;
  pluralLabel: string;
  Icon: typeof MousePointer2;
  description: string;
}[] = [
  {
    id: "nooks-cranny",
    label: "Nook's Cranny",
    toolLabel: "Nook's Cranny",
    pluralLabel: "Nook's Cranny",
    Icon: Store,
    description: "Place Nook's Cranny",
  },
  {
    id: "resident-services",
    label: "Resident Services",
    toolLabel: "Resident Services",
    pluralLabel: "Resident Services",
    Icon: Building2,
    description: "Place Resident Services",
  },
  {
    id: "museum",
    label: "Museum",
    toolLabel: "Museum",
    pluralLabel: "Museums",
    Icon: Landmark,
    description: "Place the museum",
  },
  {
    id: "able-sisters",
    label: "Able Sisters",
    toolLabel: "Able Sisters",
    pluralLabel: "Able Sisters",
    Icon: Shirt,
    description: "Place Able Sisters",
  },
  {
    id: "hotel",
    label: "Hotel",
    toolLabel: "Hotel",
    pluralLabel: "Hotels",
    Icon: Hotel,
    description: "Place the hotel",
  },
  {
    id: "airport",
    label: "Airport",
    toolLabel: "Airport",
    pluralLabel: "Airports",
    Icon: Building2,
    description: "Place a colorful island terminal with a wooden seaplane dock",
  },
];

const tools = ([
  {
    id: "select",
    label: "Select",
    Icon: MousePointer2,
    description: "Select, move, or pan around the island",
  },
  ...objectToolOptions.map(({ id, toolLabel, Icon, description }) => ({
    id,
    label: toolLabel,
    Icon,
    description,
  })),
  {
    id: "buildings",
    label: "Buildings",
    Icon: Building2,
    description: "Choose an island building to place",
  },
  {
    id: "terrain",
    label: "Terrain",
    Icon: Mountain,
    description: "Draw rivers, ponds, waterfalls, and cliffs",
  },
  {
    id: "path",
    label: "Path",
    Icon: Scaling,
    description: "Draw dirt, brick, or stone paths",
  },
  {
    id: "eraser",
    label: "Eraser",
    Icon: Trash2,
    description: "Erase paths and terrain features",
  },
  {
    id: "shape",
    label: "Island shape",
    Icon: Scaling,
    description: "Stretch and reshape the island outline",
  },
] satisfies {
  id: IslandTool;
  label: string;
  Icon: typeof MousePointer2;
  description: string;
}[]).sort((a, b) => {
  const aOrder = a.id === "select" ? 0 : a.id === "eraser" ? 1 : 2;
  const bOrder = b.id === "select" ? 0 : b.id === "eraser" ? 1 : 2;
  return aOrder - bOrder || a.label.localeCompare(b.label);
});

const terrainTools: {
  id: TerrainType;
  label: string;
  Icon: typeof Waves;
  description: string;
}[] = [
  {
    id: "river",
    label: "River",
    Icon: Waves,
    description: "Draw a winding river",
  },
  {
    id: "pond",
    label: "Pond",
    Icon: Waves,
    description: "Draw a freeform pond outline",
  },
  {
    id: "waterfall",
    label: "Waterfall",
    Icon: ArrowDown,
    description: "Draw a waterfall channel",
  },
  {
    id: "cliff-low",
    label: "Low cliff",
    Icon: Mountain,
    description: "Draw a low cliff edge in lighter green",
  },
  {
    id: "cliff-high",
    label: "High cliff",
    Icon: Mountain,
    description: "Draw a high cliff edge in darker green",
  },
];

const pathMaterials: {
  id: PathMaterialType;
  label: string;
}[] = [
  { id: "dirt", label: "Dirt" },
  { id: "brick", label: "Brick" },
  { id: "stone", label: "Stone" },
];

const objectOptions = [...objectToolOptions, ...buildingTools];
const allProduceItems = produceGroups.reduce<
  Array<{ id: ProduceId; label: string }>
>((items, group) => {
  items.push(...group.items);
  return items;
}, []);
const producePlacementGroups = produceGroups.filter(
  (group) => group.id === "crops" || group.id === "forageables",
);
const produceItems = producePlacementGroups.reduce<
  Array<{ id: ProduceId; label: string }>
>((items, group) => {
  items.push(...group.items);
  return items;
}, []);
const rowLabels = ["A", "B", "C", "D", "E", "F"];
const gridBlockSize = 144;
const worldUnitsPerTile = gridBlockSize / 16;

function formatFlowerColor(color: FlowerColor) {
  return color === "gold"
    ? "Gold*"
    : color[0].toUpperCase() + color.slice(1);
}

function formatHouseOption(
  options: readonly { id: string; label: string }[],
  value: string,
) {
  return options.find((option) => option.id === value)?.label ?? value;
}

function getProduceLabel(produceId: ProduceId | undefined) {
  return (
    allProduceItems.find((item) => item.id === produceId)?.label ?? "Produce"
  );
}

type StudioPage =
  | "studio"
  | "home"
  | "farm"
  | "farm-handbook"
  | "farm-scrapbook"
  | "farm-community"
  | "designer"
  | "lore"
  | "scrapbook";

type BrushMode = BrushShape | "outline";

function BrushShapePicker({
  value,
  allowOutline = false,
  onChange,
}: {
  value: BrushMode;
  allowOutline?: boolean;
  onChange: (value: BrushMode) => void;
}) {
  return (
    <fieldset className="brush-shape-picker">
      <legend className="eyebrow">Brush shape</legend>
      <div className="terrain-brush-list">
        <button
          type="button"
          className={`terrain-brush${value === "circle" ? " is-active" : ""}`}
          aria-pressed={value === "circle"}
          onClick={() => onChange("circle")}
        >
          <Circle size={15} />
          <span>Circle</span>
        </button>
        <button
          type="button"
          className={`terrain-brush${value === "square" ? " is-active" : ""}`}
          aria-pressed={value === "square"}
          onClick={() => onChange("square")}
        >
          <Square size={15} />
          <span>Square</span>
        </button>
        {allowOutline && (
          <button
            type="button"
            className={`terrain-brush${value === "outline" ? " is-active" : ""}`}
            aria-pressed={value === "outline"}
            onClick={() => onChange("outline")}
          >
            <span>Pond outline</span>
          </button>
        )}
      </div>
    </fieldset>
  );
}

function StudioHomePage({
  onOpenIsland,
  onOpenFarm,
  onOpenFeedback,
}: {
  onOpenIsland: () => void;
  onOpenFarm: () => void;
  onOpenFeedback: () => void;
}) {
  return (
    <LegalHome onOpenFeedback={onOpenFeedback}>
      <div className="studio-home-content">
        <span className="studio-home-mark" aria-hidden="true">
          <TreePine size={32} />
        </span>
        <p className="studio-home-eyebrow">A PLACE FOR YOUR DAYDREAMS</p>
        <h1>Cozy Island Studio</h1>
        <p className="studio-home-intro">
          Choose a space to begin your next adventure.
        </p>
        <nav className="studio-home-destinations" aria-label="Choose your home page">
          <button type="button" className="studio-home-card" onClick={onOpenIsland}>
            <span className="studio-home-card-icon" aria-hidden="true">
              <Map size={26} />
            </span>
            <span className="studio-home-card-copy">
              <strong>My Island Home Page</strong>
              <span>Plan your island and explore your ideas.</span>
            </span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
          <button type="button" className="studio-home-card" onClick={onOpenFarm}>
            <span className="studio-home-card-icon" aria-hidden="true">
              <Sprout size={26} />
            </span>
            <span className="studio-home-card-copy">
              <strong>My Farm Home Page</strong>
              <span>Explore your farm plans and ideas.</span>
            </span>
            <ArrowRight size={20} aria-hidden="true" />
          </button>
        </nav>
        <p className="studio-home-sync-note">
          <strong>Sign in to sync your data across all your devices.</strong>{" "}
          If you choose not to sign in, your data will be saved automatically on
          your current device only. Please note that locally saved data will not
          be available on other devices.
        </p>
      </div>
    </LegalHome>
  );
}

function FarmHomePage({
  onBack,
  onOpenHandbook,
  onOpenScrapbook,
}: {
  onBack: () => void;
  onOpenHandbook: () => void;
  onOpenScrapbook: () => void;
}) {
  const [farmState, setFarmState] = useState(() => {
    try {
      return { collection: readFarmHandbooks(), error: null as string | null };
    } catch (error) {
      return {
        collection: null,
        error: `Farms could not be loaded: ${error instanceof Error ? error.message : "device storage is unavailable."}`,
      };
    }
  });
  const [newFarmName, setNewFarmName] = useState("");
  const collection = farmState.collection;
  const activeFarm = collection?.farms.find((farm) => farm.id === collection.activeFarmId);
  const farmName = activeFarm?.handbook.farmName.trim() || "My Farm";
  const duplicateFarmName = collection?.farms.some((farm) =>
    (farm.handbook.farmName.trim() || "My Farm").toLowerCase() === newFarmName.trim().toLowerCase(),
  ) ?? false;

  const selectFarm = (id: string) => {
    try {
      const current = readFarmHandbooks();
      if (!current.farms.some((farm) => farm.id === id)) throw new Error("That farm no longer exists.");
      const next = { ...current, activeFarmId: id };
      saveFarmHandbooks(next);
      setFarmState({ collection: next, error: null });
    } catch (error) {
      setFarmState((current) => ({ ...current, error: `Farm could not be opened: ${error instanceof Error ? error.message : "device storage is unavailable."}` }));
    }
  };

  const createFarm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newFarmName.trim();
    if (!name) return;
    try {
      const current = readFarmHandbooks();
      if (current.farms.some((farm) => (farm.handbook.farmName.trim() || "My Farm").toLowerCase() === name.toLowerCase())) {
        throw new Error("A farm with this name already exists.");
      }
      const id = crypto.randomUUID();
      const next = {
        ...current,
        activeFarmId: id,
        farms: [...current.farms, { id, handbook: emptyFarmHandbook(name) }],
      };
      saveFarmHandbooks(next);
      setFarmState({ collection: next, error: null });
      setNewFarmName("");
    } catch (error) {
      setFarmState((current) => ({ ...current, error: `Farm could not be created: ${error instanceof Error ? error.message : "device storage is unavailable."}` }));
    }
  };
  const destinations = [
    { label: "Farm Designer", Icon: Map, onClick: undefined },
    { label: "Farm Handbook", Icon: BookOpen, onClick: onOpenHandbook },
    { label: "Farm Scrapbook", Icon: Images, onClick: onOpenScrapbook },
  ];

  return (
    <div className="landing-page">
      <div className="landing-content">
        <div className="landing-contents">
          <button type="button" className="studio-home-back" aria-label="Return to studio home" onClick={onBack}>
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Cozy Island Studio home</span>
          </button>
          <h1>{collection ? farmName : "Farm name unavailable"}</h1>
          {farmState.error && <p className="landing-error" role="alert">{farmState.error}</p>}
          <nav className="landing-navigation" aria-label="Choose a farm page">
            {destinations.map(({ label, Icon, onClick }) => (
              <button
                key={label}
                type="button"
                className="landing-destination"
                disabled={!onClick}
                onClick={onClick}
              >
                <span className="landing-destination-icon">
                  <Icon size={22} />
                </span>
                <span className="landing-destination-copy">
                  <span>{label}</span>
                  {!onClick && <small>Coming soon</small>}
                </span>
                {onClick && <ArrowRight size={18} aria-hidden="true" />}
              </button>
            ))}
          </nav>
        </div>
        {collection && (
          <section className="farm-switcher" aria-labelledby="farm-switcher-title">
            <h2 id="farm-switcher-title">Your farms</h2>
            <p>Each farm has its own handbook, Community Center checklist, and scrapbook. Changes save automatically.</p>
            <div className="farm-switcher-list">
              {collection.farms.map((farm) => (
                <button key={farm.id} type="button" aria-pressed={farm.id === collection.activeFarmId} onClick={() => selectFarm(farm.id)}>
                  {farm.handbook.farmName.trim() || "My Farm"}
                  {farm.id === collection.activeFarmId && <span>Current farm</span>}
                </button>
              ))}
            </div>
            <form className="farm-switcher-create" onSubmit={createFarm}>
              <label>
                <span>New farm name</span>
                <input value={newFarmName} onChange={(event) => setNewFarmName(event.target.value)} placeholder="Name your farm" maxLength={120} />
              </label>
              <button type="submit" disabled={!newFarmName.trim() || duplicateFarmName}>Create farm</button>
            </form>
            {newFarmName.trim() && duplicateFarmName && <p role="alert">A farm with this name already exists.</p>}
          </section>
        )}
        <article className="welcome-letter" aria-labelledby="farm-welcome-letter-title">
          <h2 id="farm-welcome-letter-title">✦ A Letter from Grandpa ✦</h2>
          <div className="welcome-letter-body">
            <p>My Dear Grandchild,</p>
            <p>
              If you&apos;re reading this, you&apos;ve already begun building a
              life of your own here in the valley.
            </p>
            <p>
              A successful farm isn&apos;t measured only by its crops or gold.
              It&apos;s measured by the memories made, the friendships cultivated,
              and the stories created along the way.
            </p>
            <p>
              Keep this journal close as you work toward your goals. Use it to
              plan your seasons, track your progress, and remember the little
              details that might otherwise be forgotten.
            </p>
            <p>
              The farm will continue to grow with every passing year, and so
              will the story behind it.
            </p>
            <p>Make it a good one.</p>
            <div className="welcome-letter-signature">
              <p>With love,</p>
              <p className="welcome-letter-name">Grandpa</p>
            </div>
          </div>
          <p className="welcome-letter-credit">
            Cozy Island Studio was created and is maintained by Kayleigh.
          </p>
        </article>
      </div>
    </div>
  );
}

function LandingPage({
  islandName,
  onNavigate,
}: {
  islandName: string;
  onNavigate: (page: StudioPage) => void;
}) {
  const [nameState] = useState(() => {
    try {
      return { name: readSavedIslandName() ?? islandName, error: null };
    } catch (error) {
      return {
        name: "Island name unavailable",
        error: `Island name could not be loaded: ${error instanceof Error ? error.message : "device storage is unavailable."}`,
      };
    }
  });

  const destinations = [
    { page: "designer", label: "Island Designer", Icon: Map },
    { page: "lore", label: "Island Handbook", Icon: BookOpen },
    { page: "scrapbook", label: "Scrapbook", Icon: Images },
  ] as const;

  return (
    <div className="landing-page">
      <div className="landing-content">
        <div className="landing-contents">
          <button
            type="button"
            className="studio-home-back"
            aria-label="Return to studio home"
            onClick={() => onNavigate("studio")}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Cozy Island Studio home</span>
          </button>
          <h1>{nameState.name}</h1>
          {nameState.error && (
            <p className="landing-error" role="alert">
              {nameState.error}
            </p>
          )}
          <nav className="landing-navigation" aria-label="Choose a page">
            {destinations.map(({ page, label, Icon }) => (
              <button
                key={page}
                type="button"
                className="landing-destination"
                onClick={() => onNavigate(page)}
              >
                <span className="landing-destination-icon">
                  <Icon size={22} />
                </span>
                <span>{label}</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            ))}
          </nav>
        </div>
        <article className="welcome-letter" aria-labelledby="welcome-letter-title">
          <h2 id="welcome-letter-title">✦ A Welcome from Willow ✦</h2>
          <div className="welcome-letter-body">
            <p>Hello, traveler, and welcome to Cozy Island Studio.</p>
            <p>
              My name is Willow, and you&apos;ll find me wandering the pathways,
              tending flower gardens, and dreaming up new possibilities across
              these islands. Before you begin your own adventure, I&apos;d like
              to thank you for visiting and spending a little time here.
            </p>
            <p>
              Cozy Island Studio grew from a simple idea: every island begins as
              a dream long before the first path is laid or the first flower
              blooms. This studio was created as a place where those dreams can
              take shape. A place to experiment with layouts, plan stories,
              imagine new spaces, and bring island ideas to life before making
              changes in the game itself.
            </p>
            <p>
              The studio was lovingly created by Kayleigh, an island designer
              who wanted a creative companion for fellow Animal Crossing
              players. After spending countless hours planning, redesigning, and
              imagining what&apos;s possible, the dream of a better
              island-planning tool slowly became Cozy Island Studio.
            </p>
            <p>
              Like any island, this one is always growing. New ideas arrive with
              the tide, new paths appear, and there&apos;s always room for
              improvement. If you discover something that isn&apos;t working
              quite right, have a suggestion for a future feature, or simply
              want to share your thoughts, I&apos;d be delighted to hear from
              you. Every piece of feedback helps this little studio become
              something even more wonderful.
            </p>
            <p>
              Thank you for stopping by and being part of the journey. May your
              creativity bloom, your inspiration flourish, and your island
              become a place that feels uniquely your own.
            </p>
            <div className="welcome-letter-signature">
              <p>With warm wishes,</p>
              <p className="welcome-letter-name">Willow 🌿</p>
              <p className="welcome-letter-subtitle">A friendly face among the islands</p>
            </div>
          </div>
          <p className="welcome-letter-credit">
            Cozy Island Studio was created and is maintained by Kayleigh.
          </p>
        </article>
      </div>
    </div>
  );
}

function App({ feedbackUserId }: { feedbackUserId: string | null }) {

  const [initialDraft] = useState(readIslandDraft);
  const hasSavedDraft = useRef(initialDraft !== null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] =
    useState(false);

  const [activePage, setActivePage] = useState<StudioPage>("studio");

  const [selectedTool, setSelectedTool] = useState<IslandTool>("tree");
  const [selectedTerrainType, setSelectedTerrainType] =
    useState<TerrainType>("river");
  const [selectedBuildingType, setSelectedBuildingType] =
    useState<BuildingType>("nooks-cranny");
  const [selectedAirportColor, setSelectedAirportColor] =
    useState<AirportColor>("yellow");
  const [selectedPathMaterial, setSelectedPathMaterial] =
    useState<PathMaterialType>("dirt");
  const [terrainBrushShape, setTerrainBrushShape] = useState<BrushShape>("circle");
  const [pathBrushShape, setPathBrushShape] = useState<BrushShape>("circle");
  const [eraserMode, setEraserMode] = useState<EraserMode>("feature");
  const [usePondOutline, setUsePondOutline] = useState(true);
  const [selectedFlowerSpecies, setSelectedFlowerSpecies] =
    useState<FlowerSpecies>("rose");
  const [selectedFlowerColor, setSelectedFlowerColor] =
    useState<FlowerColor>("red");
  const [selectedFruitTreeType, setSelectedFruitTreeType] =
    useState<FruitTreeType>("regular");
  const [selectedProduceId, setSelectedProduceId] =
    useState<ProduceId>("carrot");
  const [selectedRockSize, setSelectedRockSize] =
    useState<RockSize>("large");
  const [villagerHouseDesign, setVillagerHouseDesign] =
    useState<VillagerHouseDesign>({ ...defaultVillagerHouseDesign });
  const [versionStorage, setVersionStorage] = useState(() => {
    try {
      return {
        versions: loadSavedIslandVersions(),
        error: null as string | null,
        unavailable: false,
      };
    } catch (error) {
      return {
        versions: [] as SavedIslandVersion[],
        error:
          error instanceof Error
            ? error.message
            : "Saved island versions could not be loaded.",
        unavailable: true,
      };
    }
  });
  const { versions, error: storageError, unavailable: versionsUnavailable } =
    versionStorage;
  const [currentIslandName, setCurrentIslandName] = useState(initialDraft?.name ?? "My Island");
  const [activeVersionId, setActiveVersionId] = useState<string | null>(initialDraft?.activeVersionId ?? null);
  const [savedDesignJson, setSavedDesignJson] = useState(() =>
    initialDraft?.savedDesignJson ?? JSON.stringify(createEmptyIslandDesign()),
  );
  const [dialogMode, setDialogMode] = useState<"save" | "open" | null>(null);
  const [versionName, setVersionName] = useState("");
  const [selectedVersionIds, setSelectedVersionIds] = useState<string[]>([]);
  const selectedFlowerDefinition = getFlowerSpecies(selectedFlowerSpecies);
  const selectedFlowerColors = getFlowerColors(selectedFlowerSpecies);
  const {
    objects,
    terrainFeatures,
    pathFeatures,
    islandCoastline,
    riverLayout,
    riverMouths,
    hiddenBeachAngle,
    peninsulaAngle,
    peninsulaRotation,
    houseRemodelingProgress,
    produceTracker,
    selectedObjectId,
    removeObject,
    setProduceTracker,
    setHouseRemodelingProgress,
    updateVillagerHouseDesign,
    updateAirportColor,
    undoStack,
    undo,
    replaceDesign,
  } = useIslandStore();
  const currentDesign = useMemo<IslandDesignSnapshot>(
    () => ({
      objects,
      terrainFeatures,
      pathFeatures,
      islandCoastline,
      riverLayout,
      riverMouths,
      hiddenBeachAngle,
      peninsulaAngle,
      peninsulaRotation,
      houseRemodelingProgress,
      produceTracker,
    }),
    [
      objects,
      terrainFeatures,
      pathFeatures,
      islandCoastline,
      riverLayout,
      riverMouths,
      hiddenBeachAngle,
      peninsulaAngle,
      peninsulaRotation,
      houseRemodelingProgress,
      produceTracker,
    ],
  );
  const currentDesignJson = useMemo(
    () => JSON.stringify(currentDesign),
    [currentDesign],
  );
  const isDirty = currentDesignJson !== savedDesignJson;
  useEffect(() => {
    if (
      !hasSavedDraft.current &&
      currentIslandName === "My Island" &&
      activeVersionId === null &&
      currentDesignJson === JSON.stringify(createEmptyIslandDesign()) &&
      savedDesignJson === currentDesignJson
    ) return;
    try {
      saveIslandDraft({
        schemaVersion: 1,
        name: currentIslandName,
        activeVersionId,
        savedDesignJson,
        design: currentDesign,
      });
      hasSavedDraft.current = true;
    } catch (error) {
      setDraftError(error instanceof Error ? error.message : "The island draft could not be saved.");
    }
  }, [activeVersionId, currentDesign, currentDesignJson, currentIslandName, initialDraft, savedDesignJson]);
  const isHouseRemodelingUnlocked =
    houseRemodelingProgress.ownsHappyHomeParadise &&
    houseRemodelingProgress.vacationHomesCompleted >= 30 &&
    houseRemodelingProgress.resortFacilitiesUnlocked;
  const hasDuplicateVersionName = versions.some(
    (version) => version.name.toLowerCase() === versionName.trim().toLowerCase(),
  );
  const allVersionsSelected =
    versions.length > 0 &&
    versions.every((version) => selectedVersionIds.includes(version.id));
  const selectedObject = useMemo(
    () => objects.find((object) => object.id === selectedObjectId) ?? null,
    [objects, selectedObjectId],
  );
  const selectedGridLocation = selectedObject
    ? `${rowLabels[Math.min(rowLabels.length - 1, Math.floor(selectedObject.y / gridBlockSize))]}${Math.min(7, Math.floor(selectedObject.x / gridBlockSize) + 1)}`
    : null;
  const selectedObjectOption = selectedObject
    ? objectOptions.find((option) => option.id === selectedObject.type)
    : null;
  const SelectedObjectIcon = selectedObjectOption?.Icon ?? Building2;
  const bridgeCount = objects.filter((object) => object.type === "bridge").length;
  const inclineCount = objects.filter((object) => object.type === "incline").length;
  const dockCount = objects.filter((object) => object.type === "dock").length;
  const villagerHomeCount = objects.filter(
    (object) => object.type === "villager-home",
  ).length;
  const playerHomeCount = objects.filter(
    (object) => object.type === "player-home",
  ).length;
  const selectedBuildingCount = objects.filter(
    (object) => object.type === selectedBuildingType,
  ).length;
  const selectedBuildingLabel =
    buildingTools.find((building) => building.id === selectedBuildingType)
      ?.label ?? "Building";

  const showOpenVersions = () => {
    setSelectedVersionIds([]);
    setDialogMode("open");
  };

  const openVersion = (version: SavedIslandVersion) => {
    if (
      isDirty &&
      !window.confirm(
        "You have unsaved changes. Opening this version will discard them. Continue?",
      )
    ) {
      return;
    }

    const design = {
      ...version.design,
      objects: version.design.objects.map((object) =>
        object.type === "dock" &&
        object.rotation === undefined &&
        object.width === 4 * worldUnitsPerTile &&
        object.height === 8 * worldUnitsPerTile
          ? {
              ...object,
              width: 8 * worldUnitsPerTile,
              height: 4 * worldUnitsPerTile,
            }
          : object,
      ),
      riverMouths: version.design.riverMouths.map((riverMouth) => ({
        ...riverMouth,
        rotation: riverMouth.rotation ?? 0,
      })),
      hiddenBeachAngle:
        version.design.hiddenBeachAngle ?? defaultHiddenBeachAngle,
      peninsulaAngle:
        version.design.peninsulaAngle ?? defaultPeninsulaAngle,
      peninsulaRotation:
        version.design.peninsulaRotation ?? defaultPeninsulaRotation,
      houseRemodelingProgress:
        version.design.houseRemodelingProgress ??
        { ...defaultHouseRemodelingProgress },
      produceTracker: version.design.produceTracker
        ? {
            ...version.design.produceTracker,
            collected: [...version.design.produceTracker.collected],
          }
        : { ...defaultProduceTracker, collected: [] },
    };
    replaceDesign(design);
    setCurrentIslandName(version.name);
    setActiveVersionId(version.id);
    setSavedDesignJson(JSON.stringify(design));
    setSelectedVersionIds([]);
    setDialogMode(null);
  };

  const clearIsland = () => {
    const emptyDesign = createEmptyIslandDesign();
    replaceDesign(emptyDesign);
    setCurrentIslandName("New Island");
    setActiveVersionId(null);
    setSavedDesignJson(JSON.stringify(emptyDesign));
    setDialogMode(null);
  };

  const startNewIsland = () => {
    if (
      isDirty &&
      !window.confirm(
        "You have unsaved changes. Starting a new island will discard them. Continue?",
      )
    ) {
      return;
    }

    clearIsland();
  };

  const resetIsland = () => {
    if (
      !window.confirm(
        "Reset this island and clear its map, paths, terrain, and produce tracking? Saved versions will not be deleted; use Open to restore one.",
      )
    ) {
      return;
    }

    clearIsland();
  };

  const saveVersion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = versionName.trim();
    if (!name || hasDuplicateVersionName || versionsUnavailable) return;

    const version: SavedIslandVersion = {
      id: crypto.randomUUID(),
      name,
      createdAt: new Date().toISOString(),
      design: currentDesign,
    };
    const nextVersions = [version, ...versions];

    try {
      persistSavedIslandVersions(nextVersions);
      setVersionStorage({
        versions: nextVersions,
        error: null,
        unavailable: false,
      });
      setCurrentIslandName(name);
      setActiveVersionId(version.id);
      setSavedDesignJson(currentDesignJson);
      setVersionName("");
      setDialogMode(null);
    } catch (error) {
      setVersionStorage((current) => ({
        ...current,
        error:
          error instanceof Error
            ? error.message
            : "This island version could not be saved.",
      }));
    }
  };

  const deleteSelectedVersions = () => {
    const selectedVersions = versions.filter((version) =>
      selectedVersionIds.includes(version.id),
    );
    if (selectedVersions.length === 0 || versionsUnavailable) return;

    const names = selectedVersions.map((version) => `"${version.name}"`).join(", ");
    const countLabel =
      selectedVersions.length === 1
        ? "this saved version"
        : `${selectedVersions.length} saved versions`;
    if (
      !window.confirm(
        `Permanently delete ${countLabel}: ${names}? This cannot be undone.`,
      )
    ) {
      return;
    }

    const idsToDelete = new Set(selectedVersions.map((version) => version.id));
    const nextVersions = versions.filter(
      (version) => !idsToDelete.has(version.id),
    );

    try {
      persistSavedIslandVersions(nextVersions);
      setVersionStorage({
        versions: nextVersions,
        error: null,
        unavailable: false,
      });
      setSelectedVersionIds([]);

      if (activeVersionId && idsToDelete.has(activeVersionId)) {
        setCurrentIslandName("New Island");
        setActiveVersionId(null);
        setSavedDesignJson("");
      }
    } catch (error) {
      setVersionStorage((current) => ({
        ...current,
        error:
          error instanceof Error
            ? error.message
            : "Selected island versions could not be deleted.",
      }));
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && dialogMode !== null) {
        setDialogMode(null);
        return;
      }

      if (activePage !== "designer") return;

      const target = event.target;
      const isEditingText =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable);

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "z" &&
        !event.shiftKey &&
        !isEditingText
      ) {
        event.preventDefault();
        undo();
        return;
      }

      if (
        dialogMode === null &&
        (event.key === "Delete" || event.key === "Backspace") &&
        selectedObjectId &&
        !isEditingText
      ) {
        event.preventDefault();
        removeObject(selectedObjectId);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePage, dialogMode, removeObject, selectedObjectId, undo]);

  return (
    <main className="app-shell">
      {activePage === "farm-scrapbook" || activePage === "farm-handbook" || activePage === "farm-community" ? (
      <header className="topbar">
        <button
          type="button"
          className="brand"
          aria-label="Return to farm home"
          onClick={() => setActivePage("farm")}
        >
          <span className="brand-mark" aria-hidden="true">
            <Sprout size={22} />
          </span>
          <span>
            <strong>Cozy Island Studio</strong>
            <small>My Farm</small>
          </span>
        </button>
        <div className="farm-header-actions">
          <button
            type="button"
            className="header-action"
            aria-label="Return to farm home"
            onClick={() => setActivePage("farm")}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Farm home</span>
          </button>
          <button
            type="button"
            className="header-action studio-home-header-action"
            aria-label="Return to studio home"
            title="Return to studio home"
            onClick={() => setActivePage("studio")}
          >
            <House size={15} aria-hidden="true" />
            <span>Studio home</span>
          </button>
          <nav className="page-navigation" aria-label="Farm pages">
            {activePage !== "farm-handbook" && (
              <button
                type="button"
                className="header-action header-action-nav"
                aria-label="Open farm handbook"
                title="Open farm handbook"
                onClick={() => setActivePage("farm-handbook")}
              >
                <BookOpen size={15} aria-hidden="true" />
                <span>Farm Handbook</span>
              </button>
            )}
            {activePage !== "farm-scrapbook" && (
              <button
                type="button"
                className="header-action header-action-nav"
                aria-label="Open farm scrapbook"
                title="Open farm scrapbook"
                onClick={() => setActivePage("farm-scrapbook")}
              >
                <Images size={15} aria-hidden="true" />
                <span>Scrapbook</span>
              </button>
            )}
            {activePage !== "farm-community" && (
              <button
                type="button"
                className="header-action header-action-nav"
                aria-label="Open community center"
                title="Open community center"
                onClick={() => setActivePage("farm-community")}
              >
                <Landmark size={15} aria-hidden="true" />
                <span>Community Center</span>
              </button>
            )}
            <button
              type="button"
              className="header-action header-action-nav"
              aria-label="Send feedback"
              title="Send feedback"
              onClick={() => setShowFeedback(true)}
            >
              <MessageCircle size={15} aria-hidden="true" />
              <span>Feedback</span>
            </button>
          </nav>
        </div>
      </header>
      ) : activePage !== "studio" && activePage !== "home" && activePage !== "farm" && (
      <header className="topbar">
        <button
          type="button"
          className="brand"
          aria-label="Return to island home"
          onClick={() => setActivePage("home")}
        >
          <span className="brand-mark" aria-hidden="true">
            <TreePine size={22} />
          </span>
          <span>
            <strong>Cozy Island Studio</strong>
            <small>Make room for daydreams</small>
          </span>
        </button>
        <button
          type="button"
          className="header-action studio-home-header-action"
          aria-label="Return to studio home"
          title="Return to studio home"
          onClick={() => setActivePage("studio")}
        >
          <House size={15} aria-hidden="true" />
          <span>Studio home</span>
        </button>
        <div className="project-name">
          <span className="project-dot" />
          <span className="project-title" title={currentIslandName}>
            {currentIslandName}
          </span>
          <span className={`project-status${isDirty ? " is-dirty" : ""}`}>
            {isDirty
              ? "Unsaved changes"
              : activeVersionId
                ? "Saved version"
                : "New island"}
          </span>
        </div>
        <div className="topbar-meta">
          <nav className="page-navigation" aria-label="Studio pages">
            {activePage !== "designer" && (
              <button
                type="button"
                className="header-action header-action-nav"
                aria-label="Return to island designer"
                title="Return to island designer"
                onClick={() => setActivePage("designer")}
              >
                <ArrowLeft size={15} />
                <span>Designer</span>
              </button>
            )}
            {activePage !== "lore" && (
              <button
                type="button"
                className="header-action header-action-nav"
                aria-label="Open island handbook"
                title="Open island handbook"
                onClick={() => setActivePage("lore")}
              >
                <BookOpen size={15} />
                <span>Island Handbook</span>
              </button>
            )}
            {activePage !== "scrapbook" && (
              <button
                type="button"
                className="header-action header-action-nav"
                aria-label="Open island scrapbook"
                title="Open island scrapbook"
                onClick={() => setActivePage("scrapbook")}
              >
                <Images size={15} />
                <span>Scrapbook</span>
              </button>
            )}
            <button
              type="button"
              className="header-action header-action-nav"
              aria-label="Send feedback"
              title="Send feedback"
              onClick={() => setShowFeedback(true)}
            >
              <MessageCircle size={15} aria-hidden="true" />
              <span>Feedback</span>
            </button>
          </nav>
          {activePage === "designer" && (
            <>
              <div className="version-actions" aria-label="Island version actions">
                <button
                  type="button"
                  className="header-action"
                  onClick={undo}
                  disabled={undoStack.length === 0}
                  title="Undo the last change (Ctrl/Command+Z)"
                >
                  <Undo2 size={15} />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  className="header-action"
                  onClick={startNewIsland}
                >
                  <Plus size={15} />
                  <span>New</span>
                </button>
                <button
                  type="button"
                  className="header-action"
                  onClick={resetIsland}
                  title="Clear the current island without deleting saved versions"
                  aria-label="Reset island"
                >
                  <RotateCcw size={15} />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  className="header-action"
                  onClick={showOpenVersions}
                  disabled={versionsUnavailable}
                >
                  <FolderOpen size={15} />
                  <span>Open</span>
                </button>
                <button
                  type="button"
                  className="header-action header-action-primary"
                  onClick={() => {
                    setVersionName("");
                    setDialogMode("save");
                  }}
                  disabled={versionsUnavailable}
                >
                  <Save size={15} />
                  <span>Save version</span>
                </button>
              </div>
              <span className="object-count">
                {objects.length} {objects.length === 1 ? "object" : "objects"}
              </span>
            </>
          )}
          <span className="avatar" aria-label="Island planner">
            CI
          </span>
        </div>
      </header>
      )}

      {activePage === "studio" ? (
        <StudioHomePage
          onOpenIsland={() => setActivePage("home")}
          onOpenFarm={() => setActivePage("farm")}
          onOpenFeedback={() => setShowFeedback(true)}
        />
      ) : activePage === "farm" ? (
        <FarmHomePage
          onBack={() => setActivePage("studio")}
          onOpenHandbook={() => setActivePage("farm-handbook")}
          onOpenScrapbook={() => setActivePage("farm-scrapbook")}
        />
      ) : activePage === "farm-handbook" ? (
        <FarmHandbookPage onOpenCommunityCenter={() => setActivePage("farm-community")} />
      ) : activePage === "farm-scrapbook" ? (
        <IslandScrapbookPage key="farm" kind="farm" />
      ) : activePage === "farm-community" ? (
        <CommunityCenterPage />
      ) : activePage === "home" ? (
        <LandingPage islandName={currentIslandName} onNavigate={setActivePage} />
      ) : activePage === "designer" ? (
      <div className="workspace">
        <aside className="panel catalog-panel" aria-label="Object catalog">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR TOOLKIT</span>
              <h1>Island tools</h1>
            </div>
            <span className="tool-count">{tools.length}</span>
          </div>
          <p className="panel-intro">
            {selectedTool === "terrain"
              ? "Choose a terrain brush and draw directly on the island."
              : selectedTool === "shape"
                ? "Drag the large handles to stretch; drag shoreline points to customize the outline."
                : selectedTool === "buildings"
                  ? selectedBuildingType === "airport"
                    ? "Choose a terminal color, then place the airport near the shoreline."
                    : "Choose a building, then click its location on the island."
                  : selectedTool === "path"
                    ? "Choose a material, then draw paths directly on the island."
                    : selectedTool === "eraser"
                      ? "Choose whether to erase whole features or brush away small areas."
                      : selectedTool === "flower"
                        ? "Choose a species and color, then place flowers on the island."
                        : selectedTool === "produce"
                                  ? "Choose a crop or forageable type to place on the island. Fruit is available as tree varieties."
                        : selectedTool === "villager-home"
                          ? "Set house styles, HHP progress, and interior planning notes."
                          : selectedTool === "dock"
                              ? "Place a horizontal dock near the shore; select it to move, rotate, or resize."
                        : selectedTool === "tree"
                          ? "Choose a tree variety, then click anywhere on the island to place it."
                            : selectedTool === "bridge"
                              ? "Click a river to place a wooden bridge across the channel."
                              : selectedTool === "incline"
                                ? "Place an incline across a cliff edge; select it to rotate or resize."
                            : selectedTool === "rock"
                              ? "Choose a rock size, then click anywhere on the island to place it."
                          : "Choose a tool, then click anywhere on the island to place it."}
          </p>

          <div className="tool-list" role="toolbar" aria-label="Island tools">
            {tools.map(({ id, label, Icon, description }) => {
              const isBridge = id === "bridge";
              const isIncline = id === "incline";
              const isVillagerHome = id === "villager-home";
              const isPlayerHome = id === "player-home";
              const isDock = id === "dock";
              const placementLimit = isBridge
                ? objectPlacementLimits.bridge
                : isIncline
                  ? objectPlacementLimits.incline
                  : isVillagerHome
                    ? objectPlacementLimits["villager-home"]
                    : isPlayerHome
                      ? objectPlacementLimits["player-home"]
                      : isDock
                        ? objectPlacementLimits.dock
                        : null;
              const placedCount = isBridge
                ? bridgeCount
                : isIncline
                  ? inclineCount
                  : isVillagerHome
                    ? villagerHomeCount
                    : isPlayerHome
                      ? playerHomeCount
                      : isDock
                        ? dockCount
                        : null;
              const limitReached =
                placementLimit !== null && placedCount !== null
                  ? placedCount >= placementLimit
                  : false;

              return (
                <button
                  key={id}
                  type="button"
                  className={`tool-button${selectedTool === id ? " is-active" : ""}`}
                  aria-pressed={selectedTool === id}
                  disabled={limitReached && !isVillagerHome}
                  title={
                    limitReached
                      ? `${label} limit reached (${placementLimit}/${placementLimit}). Remove one to place another.`
                      : description
                  }
                  onClick={() => setSelectedTool(id)}
                >
                  <span className={`tool-icon tool-icon-${id}`}>
                    <Icon size={20} strokeWidth={1.8} />
                  </span>
                  <span className="tool-label">{label}</span>
                  {placementLimit !== null && placedCount !== null && (
                    <span
                      className={`tool-limit-count${limitReached ? " is-limit-reached" : ""}`}
                    >
                      {placedCount}/{placementLimit}
                    </span>
                  )}
                  {selectedTool === id && <span className="active-indicator" />}
                </button>
              );
            })}
          </div>
          {selectedTool === "bridge" && bridgeCount >= objectPlacementLimits.bridge && (
            <p className="placement-limit-hint">
              Island limit reached: {bridgeCount}/{objectPlacementLimits.bridge} bridges.
            </p>
          )}
          {selectedTool === "incline" && inclineCount >= objectPlacementLimits.incline && (
            <p className="placement-limit-hint">
              Island limit reached: {inclineCount}/{objectPlacementLimits.incline} inclines.
            </p>
          )}
          {selectedTool === "dock" && dockCount >= objectPlacementLimits.dock && (
            <p className="placement-limit-hint">
              Island limit reached: {dockCount}/{objectPlacementLimits.dock} dock.
            </p>
          )}
          {selectedTool === "villager-home" &&
            villagerHomeCount >= objectPlacementLimits["villager-home"] && (
              <p className="placement-limit-hint">
                Villager limit reached: {villagerHomeCount}/
                {objectPlacementLimits["villager-home"]} animal villagers. You
                can still edit the selected home.
              </p>
            )}
          {selectedTool === "player-home" &&
            playerHomeCount >= objectPlacementLimits["player-home"] && (
              <p className="placement-limit-hint">
                Player profile limit reached: {playerHomeCount}/
                {objectPlacementLimits["player-home"]}.
              </p>
            )}

          {selectedTool === "rock" && (
            <div className="terrain-brush-panel">
              <span className="eyebrow">ROCK SIZE</span>
              <div className="terrain-brush-list">
                {([
                  { id: "small", label: "Small rocks" },
                  { id: "large", label: "Large cluster" },
                ] as const).map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className={`terrain-brush${selectedRockSize === id ? " is-active" : ""}`}
                    aria-pressed={selectedRockSize === id}
                    onClick={() => setSelectedRockSize(id)}
                  >
                    <Mountain size={14} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <p className="terrain-brush-hint">
                Small rocks place as individual boulders; large rocks form a
                rounded cluster. Both can be moved and resized.
              </p>
            </div>
          )}

          {selectedTool === "tree" && (
            <div className="terrain-brush-panel">
              <span className="eyebrow">TREE TYPE</span>
              <select
                className="produce-type-select"
                aria-label="Tree type"
                value={selectedFruitTreeType}
                onChange={(event) => {
                  const tree = fruitTreeOptions.find(
                    (option) => option.id === event.target.value,
                  );
                  if (tree) setSelectedFruitTreeType(tree.id);
                }}
              >
                {fruitTreeOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="terrain-brush-hint">
                Fruit trees are placed as trees; fruit remains available in the
                collection tracker.
              </p>
            </div>
          )}

          {selectedTool === "flower" && (
            <div className="terrain-brush-panel flower-panel">
              <span className="eyebrow">FLOWER SPECIES</span>
              <div className="flower-species-list">
                {flowerCatalog.map((flower) => {
                  const variantCount =
                    flower.seedColors.length +
                    flower.hybridColors.length +
                    ("naturalSpawnColors" in flower
                      ? flower.naturalSpawnColors.length
                      : 0);
                  const variantLabel =
                    variantCount === 1 ? "variant" : "variants";

                  return (
                    <button
                      key={flower.id}
                      type="button"
                      className={`flower-species-option flower-species-option-${flower.id}${selectedFlowerSpecies === flower.id ? " is-active" : ""}`}
                      aria-label={`${flower.label}, ${variantCount} total ${variantLabel}`}
                      aria-pressed={selectedFlowerSpecies === flower.id}
                      title={`${variantCount} total color ${variantLabel}`}
                      onClick={() => {
                        const nextSpecies = flower.id;
                        setSelectedFlowerSpecies(nextSpecies);
                        setSelectedFlowerColor(getFlowerColors(nextSpecies)[0]);
                      }}
                    >
                      <Flower2 size={15} />
                      <span>{flower.label}</span>
                      <small>
                        {variantCount} {variantLabel}
                      </small>
                    </button>
                  );
                })}
              </div>

              {"specialNote" in selectedFlowerDefinition &&
              selectedFlowerDefinition.specialNote ? (
                <p className="flower-special-note">
                  {selectedFlowerDefinition.specialNote}
                </p>
              ) : (
                <>
                  <div className="flower-color-group">
                    <span className="eyebrow">BASE SEED COLORS</span>
                    <div className="flower-color-list">
                      {selectedFlowerDefinition.seedColors.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`flower-color-option${selectedFlowerColor === color ? " is-active" : ""}`}
                          aria-label={`${formatFlowerColor(color)} ${selectedFlowerDefinition.singularLabel}`}
                          aria-pressed={selectedFlowerColor === color}
                          onClick={() => setSelectedFlowerColor(color)}
                        >
                          <span
                            className={`flower-color-swatch flower-color-${color}`}
                          />
                          <span>{formatFlowerColor(color)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flower-color-group">
                    <span className="eyebrow">HYBRID COLORS</span>
                    <div className="flower-color-list">
                      {selectedFlowerDefinition.hybridColors.map((color) => (
                        <button
                          key={color}
                          type="button"
                          className={`flower-color-option${selectedFlowerColor === color ? " is-active" : ""}`}
                          aria-label={`${formatFlowerColor(color)} ${selectedFlowerDefinition.singularLabel}`}
                          aria-pressed={selectedFlowerColor === color}
                          onClick={() => setSelectedFlowerColor(color)}
                        >
                          <span
                            className={`flower-color-swatch flower-color-${color}`}
                          />
                          <span>{formatFlowerColor(color)}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {"naturalSpawnColors" in selectedFlowerDefinition && (
                <div className="flower-color-group">
                  <span className="eyebrow">NATURAL SPAWN</span>
                  <div className="flower-color-list">
                    {selectedFlowerColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`flower-color-option${selectedFlowerColor === color ? " is-active" : ""}`}
                        aria-label={`${formatFlowerColor(color)} ${selectedFlowerDefinition.singularLabel}`}
                        aria-pressed={selectedFlowerColor === color}
                        onClick={() => setSelectedFlowerColor(color)}
                      >
                        <span
                          className={`flower-color-swatch flower-color-${color}`}
                        />
                        <span>{formatFlowerColor(color)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {selectedTool === "produce" && (
            <div className="terrain-brush-panel">
              <span className="eyebrow">PRODUCE TYPE</span>
              <select
                className="produce-type-select"
                aria-label="Produce type"
                value={selectedProduceId}
                onChange={(event) => {
                  const produce = produceItems.find(
                    (item) => item.id === event.target.value,
                  );
                  if (produce) setSelectedProduceId(produce.id);
                }}
              >
                {producePlacementGroups.map((group) => (
                  <optgroup key={group.id} label={group.label}>
                    {group.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <p className="terrain-brush-hint">
                Choose a produce type, then click the island to place it. Placed
                items can be moved, resized, and deleted independently of the
                tracker.
              </p>
            </div>
          )}

          {selectedTool === "villager-home" && (
            <VillagerHouseDesigner
              progress={houseRemodelingProgress}
              design={villagerHouseDesign}
              canApplyToSelectedHome={
                selectedObject?.type === "villager-home" &&
                isHouseRemodelingUnlocked
              }
              onProgressChange={setHouseRemodelingProgress}
              onDesignChange={(design) =>
                setVillagerHouseDesign({
                  ...design,
                  exteriorRemodeled: isHouseRemodelingUnlocked,
                })
              }
              onApplyToSelectedHome={() => {
                if (selectedObject?.type === "villager-home") {
                  updateVillagerHouseDesign(
                    selectedObject.id,
                    {
                      ...villagerHouseDesign,
                      exteriorRemodeled: isHouseRemodelingUnlocked,
                    },
                  );
                }
              }}
            />
          )}

          {selectedTool === "terrain" && (
            <div className="terrain-brush-panel">
              <span className="eyebrow">TERRAIN BRUSH</span>
              <div className="terrain-brush-list">
                {terrainTools.map(({ id, label, Icon, description }) => (
                  <button
                    key={id}
                    type="button"
                    className={`terrain-brush${selectedTerrainType === id ? " is-active" : ""}`}
                    aria-pressed={selectedTerrainType === id}
                    title={description}
                    onClick={() => setSelectedTerrainType(id)}
                  >
                    <Icon size={15} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <BrushShapePicker
                value={
                  selectedTerrainType === "pond" && usePondOutline
                    ? "outline"
                    : terrainBrushShape
                }
                allowOutline={selectedTerrainType === "pond"}
                onChange={(mode) => {
                  if (mode === "outline") {
                    setUsePondOutline(true);
                  } else {
                    setTerrainBrushShape(mode);
                    if (selectedTerrainType === "pond") {
                      setUsePondOutline(false);
                    }
                  }
                }}
              />
              <p className="terrain-brush-hint">
                {selectedTerrainType === "pond" && usePondOutline
                  ? "Click and drag around the shoreline to draw an organic pond shape."
                  : "Click or drag across the land to paint terrain."}
              </p>
            </div>
          )}

          {selectedTool === "buildings" && (
            <div className="terrain-brush-panel">
              <span className="eyebrow">BUILDING TYPE</span>
              <div className="terrain-brush-list building-brush-list">
                {buildingTools.map(({ id, label, Icon, description }) => {
                  const count = objects.filter(
                    (object) => object.type === id,
                  ).length;
                  const limit = objectPlacementLimits[id];
                  const limitReached = count >= limit;

                  return (
                    <button
                      key={id}
                      type="button"
                      className={`terrain-brush building-brush${selectedBuildingType === id ? " is-active" : ""}`}
                      aria-pressed={selectedBuildingType === id}
                      disabled={limitReached && id !== "airport"}
                      title={
                        limitReached
                          ? `${label} limit reached (${count}/${limit}). Select the existing building to move or delete it.`
                          : description
                      }
                      onClick={() => setSelectedBuildingType(id)}
                    >
                      <Icon size={15} />
                      <span>{label}</span>
                      <small className="building-count">
                        {count}/{limit}
                      </small>
                    </button>
                  );
                })}
              </div>
              {selectedBuildingCount >=
                objectPlacementLimits[selectedBuildingType] && (
                <p className="placement-limit-hint">
                  Only one {selectedBuildingLabel} is allowed. Select the
                  existing building to move or delete it.
                </p>
              )}
              {selectedBuildingType === "hotel" && (
                <p className="terrain-brush-hint">
                  Hotel footprint defaults to 7 × 4 tiles and can be resized.
                </p>
              )}
              {selectedBuildingType === "airport" && (
                <div className="airport-color-picker">
                  <span className="eyebrow">TERMINAL COLOR</span>
                  <div className="flower-color-list airport-color-list">
                    {airportColorOptions.map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        className={`flower-color-option${selectedAirportColor === id ? " is-active" : ""}`}
                        aria-label={`${label} airport color`}
                        aria-pressed={selectedAirportColor === id}
                        onClick={() => {
                          setSelectedAirportColor(id);
                          if (selectedObject?.type === "airport") {
                            updateAirportColor(selectedObject.id, id);
                          }
                        }}
                      >
                        <span
                          className={`flower-color-swatch flower-color-${id}`}
                        />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="terrain-brush-hint">
                    Select an existing airport and choose a color here to
                    recolor it.
                  </p>
                </div>
              )}
            </div>
          )}

          {selectedTool === "path" && (
            <div className="terrain-brush-panel">
              <span className="eyebrow">PATH MATERIAL</span>
              <div className="terrain-brush-list path-brush-list">
                {pathMaterials.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    className={`terrain-brush path-brush path-brush-${id}${selectedPathMaterial === id ? " is-active" : ""}`}
                    aria-pressed={selectedPathMaterial === id}
                    onClick={() => setSelectedPathMaterial(id)}
                  >
                    <span className={`path-swatch path-swatch-${id}`} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <BrushShapePicker
                value={pathBrushShape}
                onChange={(mode) => {
                  if (mode !== "outline") setPathBrushShape(mode);
                }}
              />
              <p className="terrain-brush-hint">
                Click or drag across the land to paint a path.
              </p>
            </div>
          )}

          {selectedTool === "eraser" && (
            <fieldset className="brush-shape-picker">
              <legend className="eyebrow">Eraser mode</legend>
              <div className="terrain-brush-list">
                <button
                  type="button"
                  className={`terrain-brush${eraserMode === "feature" ? " is-active" : ""}`}
                  aria-pressed={eraserMode === "feature"}
                  onClick={() => setEraserMode("feature")}
                >
                  Whole feature
                </button>
                <button
                  type="button"
                  className={`terrain-brush${eraserMode === "brush" ? " is-active" : ""}`}
                  aria-pressed={eraserMode === "brush"}
                  onClick={() => setEraserMode("brush")}
                >
                  Brush
                </button>
              </div>
              <p className="terrain-brush-hint">
                {eraserMode === "feature"
                  ? "Click or drag over a path or terrain feature to remove it."
                  : "Click or drag to erase small areas of paths and terrain."}
              </p>
            </fieldset>
          )}

          {selectedTool === "shape" && (
            <div className="shape-instructions">
              <span className="eyebrow">RESHAPE ISLAND</span>
              <p>
                Use the larger handles around the shore to stretch the island.
                Drag the smaller points to sculpt the coastline. Select another
                tool when finished.
              </p>
            </div>
          )}

          <ProduceTracker
            tracker={produceTracker}
            onChange={setProduceTracker}
          />

          <div className="tip-card">
            <span className="tip-sparkle" aria-hidden="true">
              ✦
            </span>
            <div>
              <strong>Island tip</strong>
              <p>
                Drag blue river mouths along the shore, then use their R handles
                to angle the channels slightly. Drag the peninsula's green P
                marker along the shore and its R handle to adjust its angle.
                North cliffs hide a 5 × 3 tile beach and boat; move its golden
                marker to reposition it.
              </p>
            </div>
          </div>

          <section className="community-links" aria-label="Other Animal Crossing tools">
            <span className="eyebrow">MORE PLAYER TOOLS</span>
            <a
              className="community-link"
              href="https://www.risshella.com/villagerhunt/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Villager Hunt by Risshella (opens in a new tab)"
            >
              <span>Villager Hunt</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
            <a
              className="community-link"
              href="https://turnip.exchange/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Turnip Exchange (opens in a new tab)"
            >
              <span>Turnip Exchange</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
                        <a
              className="community-link"
              href="https://nookipedia.com/wiki/Main_Page"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Nookipedia (opens in a new tab)"
            >
              <span>Nookipedia</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </section>

          <div className="catalog-footer">
            <span className="status-dot" />
            <span>Versions save on this device; account sync status is shown above.</span>
          </div>
        </aside>

        <section className="canvas-panel" aria-label="Island canvas">
          <IslandCanvas
            islandName={currentIslandName}
            selectedTool={selectedTool}
            selectedTerrainType={selectedTerrainType}
            terrainBrushShape={
              selectedTerrainType === "pond" && usePondOutline
                ? undefined
                : terrainBrushShape
            }
            selectedBuildingType={selectedBuildingType}
            selectedAirportColor={selectedAirportColor}
            selectedPathMaterial={selectedPathMaterial}
            pathBrushShape={pathBrushShape}
            eraserMode={eraserMode}
            selectedFlowerSpecies={selectedFlowerSpecies}
            selectedFlowerColor={selectedFlowerColor}
            selectedFruitTreeType={selectedFruitTreeType}
            selectedProduceId={selectedProduceId}
            selectedRockSize={selectedRockSize}
            houseRemodelingUnlocked={isHouseRemodelingUnlocked}
            villagerHouseDesign={villagerHouseDesign}
          />
        </section>

        <aside className="panel details-panel" aria-label="Selection details">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">ISLAND OVERVIEW</span>
              <h2>Details</h2>
            </div>
          </div>

          {selectedObject ? (
            <div className="selection-card">
              <div className={`selection-icon selection-icon-${selectedObject.type}`}>
                <SelectedObjectIcon size={25} />
              </div>
              <div className="selection-title">
                <strong>{selectedObjectOption?.label ?? "Object"}</strong>
                <span>Island object</span>
              </div>
              <div className="detail-row">
                <span>Grid reference</span>
                <strong>{selectedGridLocation}</strong>
              </div>
              <div className="detail-row">
                <span>Position</span>
                <strong>
                  {Math.round(selectedObject.x / worldUnitsPerTile)},{" "}
                  {Math.round(selectedObject.y / worldUnitsPerTile)} tiles
                </strong>
              </div>
              <div className="detail-row">
                <span>Size</span>
                <strong>
                  {Math.round(selectedObject.width / worldUnitsPerTile)} ×{" "}
                  {Math.round(selectedObject.height / worldUnitsPerTile)} tiles
                </strong>
              </div>
              <div className="detail-row">
                <span>Object type</span>
                <strong>{selectedObjectOption?.label ?? "Object"}</strong>
              </div>
              {selectedObject.type === "airport" && (
                <>
                  <div className="detail-row">
                    <span>Terminal color</span>
                    <strong>
                      {formatHouseOption(
                        airportColorOptions,
                        selectedObject.airportColor ?? "yellow",
                      )}
                    </strong>
                  </div>
                  <div className="airport-color-picker airport-color-picker-details">
                    <div className="flower-color-list airport-color-list">
                      {airportColorOptions.map(({ id, label }) => (
                        <button
                          key={id}
                          type="button"
                          className={`flower-color-option${(selectedObject.airportColor ?? "yellow") === id ? " is-active" : ""}`}
                          aria-label={`Set airport color to ${label}`}
                          aria-pressed={
                            (selectedObject.airportColor ?? "yellow") === id
                          }
                          onClick={() => {
                            updateAirportColor(selectedObject.id, id);
                            setSelectedAirportColor(id);
                          }}
                        >
                          <span
                            className={`flower-color-swatch flower-color-${id}`}
                          />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              {selectedObject.type === "produce" && (
                <div className="detail-row">
                  <span>Produce type</span>
                  <strong>{getProduceLabel(selectedObject.produceId)}</strong>
                </div>
              )}
              {selectedObject.type === "tree" && (
                <div className="detail-row">
                  <span>Tree type</span>
                  <strong>
                    {formatHouseOption(
                      fruitTreeOptions,
                      selectedObject.fruitTreeType ?? "regular",
                    )}
                  </strong>
                </div>
              )}
              {(selectedObject.type === "dock" || selectedObject.type === "incline") && (
                <div className="detail-row">
                  <span>Rotation</span>
                  <strong>{Math.round(selectedObject.rotation ?? 0)}°</strong>
                </div>
              )}
              {selectedObject.type === "flower" && (
                <div className="detail-row">
                  <span>Flower variant</span>
                  <strong>
                    {getFlowerSpecies(selectedObject.flowerSpecies ?? "rose").singularLabel}
                    {" · "}
                    {formatFlowerColor(selectedObject.flowerColor ?? "red")}
                  </strong>
                </div>
              )}
              {selectedObject.type === "villager-home" &&
                (selectedObject.villagerHouseDesign?.exteriorRemodeled ? (
                  <>
                    <div className="detail-row">
                      <span>House shape</span>
                      <strong>
                        {formatHouseOption(
                          villagerHouseShapes,
                          selectedObject.villagerHouseDesign.shape,
                        )}
                      </strong>
                    </div>
                    <div className="detail-row">
                      <span>Siding</span>
                      <strong>
                        {formatHouseOption(
                          sidingMaterials,
                          selectedObject.villagerHouseDesign.sidingMaterial,
                        )}
                        {" · "}
                        {formatHouseOption(
                          houseColors,
                          selectedObject.villagerHouseDesign.sidingColor,
                        )}
                      </strong>
                    </div>
                    <div className="detail-row">
                      <span>Roof</span>
                      <strong>
                        {formatHouseOption(
                          roofMaterials,
                          selectedObject.villagerHouseDesign.roofMaterial,
                        )}
                        {" · "}
                        {formatHouseOption(
                          houseColors,
                          selectedObject.villagerHouseDesign.roofColor,
                        )}
                      </strong>
                    </div>
                    <div className="detail-row">
                      <span>Door</span>
                      <strong>
                        {formatHouseOption(
                          doorStyles,
                          selectedObject.villagerHouseDesign.doorStyle,
                        )}
                        {" · "}
                        {formatHouseOption(
                          houseColors,
                          selectedObject.villagerHouseDesign.doorColor,
                        )}
                      </strong>
                    </div>
                    <div className="detail-row">
                      <span>Door decoration</span>
                      <strong>
                        {formatHouseOption(
                          doorDecorations,
                          selectedObject.villagerHouseDesign.doorDecoration,
                        )}
                      </strong>
                    </div>
                    {(
                      [
                        ["Furniture", selectedObject.villagerHouseDesign.interiorFurniture],
                        ["Wallpaper", selectedObject.villagerHouseDesign.interiorWallpaper],
                        ["Flooring", selectedObject.villagerHouseDesign.interiorFlooring],
                        ["Lighting", selectedObject.villagerHouseDesign.interiorLighting],
                        ["Soundscape", selectedObject.villagerHouseDesign.interiorSoundscape],
                      ] as const
                    )
                      .filter(([, value]) => value.trim().length > 0)
                      .map(([label, value]) => (
                        <div className="detail-row" key={label}>
                          <span>{label}</span>
                          <strong>{value}</strong>
                        </div>
                      ))}
                  </>
                ) : (
                  <>
                    <p className="house-default-note">
                      {selectedObject.villagerHouseDesign
                        ? "Uses the villager's preset exterior. Gift plans are listed below."
                        : "Uses the villager's preset exterior and interior."}
                    </p>
                    {selectedObject.villagerHouseDesign?.interiorFurniture.trim() && (
                      <div className="detail-row">
                        <span>Furniture gifts</span>
                        <strong>
                          {selectedObject.villagerHouseDesign.interiorFurniture}
                        </strong>
                      </div>
                    )}
                    {selectedObject.villagerHouseDesign &&
                      selectedObject.villagerHouseDesign.doorDecoration !==
                        "none" && (
                        <div className="detail-row">
                          <span>Door decoration</span>
                          <strong>
                            {formatHouseOption(
                              doorDecorations,
                              selectedObject.villagerHouseDesign.doorDecoration,
                            )}
                          </strong>
                        </div>
                      )}
                  </>
                ))}
              <button
                type="button"
                className="delete-button"
                onClick={() => removeObject(selectedObject.id)}
              >
                <Trash2 size={16} />
                Delete object
              </button>
              <p className="keyboard-hint">
                Tip: press <kbd>Delete</kbd> to remove
              </p>
              <p className="resize-hint">
                {selectedObject.type === "dock" || selectedObject.type === "incline"
                  ? "Choose Select; drag the rotation handle, or a corner to resize"
                  : "Choose Select, then drag a corner handle to resize"}
              </p>
            </div>
          ) : (
            <div className="empty-selection">
              <div className="empty-selection-icon">
                <MousePointer2 size={22} />
              </div>
              <strong>Nothing selected</strong>
              <p>
                Click an object on your island to see its details, or choose a
                tool to place something new.
              </p>
            </div>
          )}

          <div className="island-summary">
            <span className="eyebrow">ON YOUR ISLAND</span>
            <div className="summary-total">
              <strong>{objects.length}</strong>
              <span>{objects.length === 1 ? "object placed" : "objects placed"}</span>
            </div>
            <div className="resident-cap-summary">
              <span>Permanent residents</span>
              <strong>{villagerHomeCount + playerHomeCount}/18</strong>
              <small>
                {villagerHomeCount}/10 animal villagers · {playerHomeCount}/8
                {" "}player profiles
              </small>
            </div>
            <div className="summary-breakdown">
              {objectOptions.map(({ id, Icon, pluralLabel }) => {
                const count = objects.filter(
                  (object) => object.type === id,
                ).length;
                const limit = getObjectPlacementLimit(id);

                return (
                  <div key={id} className={`summary-row summary-row-${id}`}>
                    <span>
                      <Icon size={15} />
                      {pluralLabel}
                    </span>
                    <strong>{limit === null ? count : `${count}/${limit}`}</strong>
                  </div>
                );
              })}
              <div className="summary-row summary-row-terrain">
                <span>
                  <Mountain size={15} />
                  Terrain features
                </span>
                <strong>{terrainFeatures.length}</strong>
              </div>
              <div className="summary-row summary-row-path">
                <span>
                  <Scaling size={15} />
                  Paths
                </span>
                <strong>{pathFeatures.length}</strong>
              </div>
            </div>
          </div>
        </aside>
      </div>
      ) : activePage === "lore" ? (
        <IslandLorePage islandName={currentIslandName} />
      ) : (
        <IslandScrapbookPage key="island" kind="island" />
      )}

      {draftError && (
        <div className="storage-error" role="alert">
          <span>Island draft could not be saved: {draftError}</span>
          <button type="button" aria-label="Dismiss draft error" onClick={() => setDraftError(null)}>
            <X size={15} />
          </button>
        </div>
      )}
      {storageError && (
        <div className="storage-error" role="alert">
          <span>{storageError}</span>
          <button
            type="button"
            aria-label="Dismiss storage error"
            onClick={() =>
              setVersionStorage((current) => ({ ...current, error: null }))
            }
          >
            <X size={15} />
          </button>
        </div>
      )}

      {dialogMode && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDialogMode(null);
          }}
        >
          <section
            className="version-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="version-dialog-title"
          >
            <div className="dialog-heading">
              <div>
                <span className="eyebrow">
                  {dialogMode === "save" ? "KEEP THIS DESIGN" : "YOUR ISLANDS"}
                </span>
                <h2 id="version-dialog-title">
                  {dialogMode === "save" ? "Save a version" : "Open a version"}
                </h2>
              </div>
              <button
                type="button"
                className="dialog-close"
                aria-label="Close dialog"
                onClick={() => setDialogMode(null)}
              >
                <X size={18} />
              </button>
            </div>

            {dialogMode === "save" ? (
              <form className="save-version-form" onSubmit={saveVersion}>
                <label htmlFor="version-name">Unique version name</label>
                <input
                  id="version-name"
                  autoFocus
                  maxLength={80}
                  value={versionName}
                  onChange={(event) => setVersionName(event.target.value)}
                  placeholder="Fantasy Island v.1.0"
                  aria-invalid={Boolean(versionName.trim() && hasDuplicateVersionName)}
                  aria-describedby="version-name-hint"
                />
                <p
                  id="version-name-hint"
                  className={
                    hasDuplicateVersionName
                      ? "version-name-hint is-error"
                      : "version-name-hint"
                  }
                >
                  {hasDuplicateVersionName
                    ? "That name is already in use. Choose a unique name."
                    : "Saving creates a separate snapshot; existing versions are never overwritten."}
                </p>
                <div className="dialog-actions">
                  <button
                    type="button"
                    className="dialog-button"
                    onClick={() => setDialogMode(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="dialog-button dialog-button-primary"
                    disabled={!versionName.trim() || hasDuplicateVersionName}
                  >
                    Save version
                  </button>
                </div>
              </form>
            ) : versions.length > 0 ? (
              <>
                <div className="saved-version-toolbar">
                  <button
                    type="button"
                    className="dialog-button"
                    onClick={() =>
                      setSelectedVersionIds(
                        allVersionsSelected
                          ? []
                          : versions.map((version) => version.id),
                      )
                    }
                  >
                    {allVersionsSelected ? "Deselect all" : "Select all"}
                  </button>
                  <button
                    type="button"
                    className="dialog-button dialog-button-danger"
                    disabled={selectedVersionIds.length === 0}
                    onClick={deleteSelectedVersions}
                  >
                    <Trash2 size={14} />
                    Delete selected ({selectedVersionIds.length})
                  </button>
                </div>
                <div className="saved-version-list">
                  {versions.map((version) => (
                    <div
                      key={version.id}
                      className={`saved-version-item${selectedVersionIds.includes(version.id) ? " is-selected" : ""}`}
                    >
                      <label className="saved-version-select">
                        <input
                          type="checkbox"
                          aria-label={`Select ${version.name} for deletion`}
                          checked={selectedVersionIds.includes(version.id)}
                          onChange={() =>
                            setSelectedVersionIds((current) =>
                              current.includes(version.id)
                                ? current.filter((id) => id !== version.id)
                                : [...current, version.id],
                            )
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="saved-version-open"
                        aria-label={`Open ${version.name}`}
                        onClick={() => openVersion(version)}
                      >
                        <span className="saved-version-copy">
                          <strong>{version.name}</strong>
                          <small>
                            Saved{" "}
                            {new Date(version.createdAt).toLocaleString(undefined, {
                              dateStyle: "medium",
                              timeStyle: "short",
                            })}
                          </small>
                        </span>
                        <FolderOpen size={17} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="empty-version-list">
                <FolderOpen size={22} />
                <strong>No saved versions yet</strong>
                <p>Save a named version to open it again later.</p>
              </div>
            )}
          </section>
        </div>
      )}
      <Feedback
          isOpen={showFeedback}
          onClose={() => setShowFeedback(false)}
          userId={feedbackUserId}
      />
    </main>
  );
}

export default App;
