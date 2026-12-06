import type {
  IslandDesignSnapshot,
  IslandObject,
  PathFeature,
  RiverLayout,
  RiverMouth,
  SavedIslandVersion,
  TerrainFeature,
  TerrainPoint,
} from "../Types/IslandObject";
import { scopedName, writeStudioValue } from "./studioStorage";
import { flowerCatalog, getFlowerColors } from "../Types/FlowerCatalog";
import {
  isFruitTreeType,
  isNativeFruit,
  isProduceId,
} from "../Types/ProduceCatalog";
import {
  doorDecorations,
  doorStyles,
  houseColors,
  roofMaterials,
  sidingMaterials,
  villagerHouseShapes,
} from "../Types/VillagerHouseCatalog";

const storageKey = "cozy-island-studio.saved-versions.v1";
const islandObjectTypes = new Set([
  "tree",
  "flower",
  "villager-home",
  "player-home",
  "campsite",
  "dock",
  "bridge",
  "incline",
  "nooks-cranny",
  "resident-services",
  "museum",
  "able-sisters",
  "hotel",
  "airport",
  "rock",
  "produce",
]);
const terrainTypes = new Set([
  "river",
  "pond",
  "waterfall",
  "cliff",
  "cliff-low",
  "cliff-high",
]);
const pathMaterials = new Set(["dirt", "brick", "stone"]);
const airportColors = new Set(["yellow", "blue", "green", "orange"]);
const riverLayouts = new Set<RiverLayout>(["east", "south", "west"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTerrainPoint(value: unknown): value is TerrainPoint {
  return (
    isRecord(value) &&
    typeof value.x === "number" &&
    Number.isFinite(value.x) &&
    typeof value.y === "number" &&
    Number.isFinite(value.y)
  );
}

function isValidVillagerHouseDesign(value: Record<string, unknown>): boolean {
  if (value.type !== "villager-home") {
    return !("villagerHouseDesign" in value);
  }
  if (!("villagerHouseDesign" in value)) return true;
  const design = value.villagerHouseDesign;
  if (!isRecord(design)) return false;

  const isAllowedId = (
    id: unknown,
    options: readonly { id: string }[],
  ): boolean =>
    typeof id === "string" && options.some((option) => option.id === id);

  return (
    typeof design.exteriorRemodeled === "boolean" &&
    isAllowedId(design.shape, villagerHouseShapes) &&
    isAllowedId(design.sidingMaterial, sidingMaterials) &&
    isAllowedId(design.sidingColor, houseColors) &&
    isAllowedId(design.roofMaterial, roofMaterials) &&
    isAllowedId(design.roofColor, houseColors) &&
    isAllowedId(design.doorStyle, doorStyles) &&
    isAllowedId(design.doorColor, houseColors) &&
    isAllowedId(design.doorDecoration, doorDecorations) &&
    typeof design.interiorFurniture === "string" &&
    typeof design.interiorWallpaper === "string" &&
    typeof design.interiorFlooring === "string" &&
    typeof design.interiorLighting === "string" &&
    typeof design.interiorSoundscape === "string"
  );
}

function isHouseRemodelingProgress(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.ownsHappyHomeParadise === "boolean" &&
    typeof value.vacationHomesCompleted === "number" &&
    Number.isInteger(value.vacationHomesCompleted) &&
    value.vacationHomesCompleted >= 0 &&
    value.vacationHomesCompleted <= 30 &&
    typeof value.resortFacilitiesUnlocked === "boolean"
  );
}

function isProduceTracker(value: unknown): boolean {
  if (
    !isRecord(value) ||
    !(value.nativeFruit === null || isNativeFruit(value.nativeFruit)) ||
    !Array.isArray(value.collected) ||
    !value.collected.every(isProduceId)
  ) {
    return false;
  }

  const collected = new Set(value.collected);
  return (
    collected.size === value.collected.length &&
    (value.nativeFruit === null || collected.has(value.nativeFruit))
  );
}

function isIslandObject(value: unknown): value is IslandObject {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    islandObjectTypes.has(String(value.type)) &&
    typeof value.x === "number" &&
    Number.isFinite(value.x) &&
    typeof value.y === "number" &&
    Number.isFinite(value.y) &&
    typeof value.width === "number" &&
    Number.isFinite(value.width) &&
    typeof value.height === "number" &&
    Number.isFinite(value.height) &&
    isValidObjectRotation(value) &&
    isValidFlowerVariant(value) &&
    isValidFruitTreeVariant(value) &&
    isValidProduceVariant(value) &&
    isValidRockSize(value) &&
    isValidAirportColor(value) &&
    isValidVillagerHouseDesign(value)
  );
}

function isValidObjectRotation(value: Record<string, unknown>): boolean {
  return value.rotation === undefined ||
    (typeof value.rotation === "number" && Number.isFinite(value.rotation));
}

function isValidFruitTreeVariant(value: Record<string, unknown>): boolean {
  return value.type !== "tree" ||
    value.fruitTreeType === undefined ||
    isFruitTreeType(value.fruitTreeType);
}

function isValidProduceVariant(value: Record<string, unknown>): boolean {
  return value.type !== "produce" || isProduceId(value.produceId);
}

function isValidRockSize(value: Record<string, unknown>): boolean {
  if (value.type !== "rock") return !("rockSize" in value);
  return (
    value.rockSize === undefined ||
    value.rockSize === "small" ||
    value.rockSize === "large"
  );
}

function isValidAirportColor(value: Record<string, unknown>): boolean {
  if (value.type !== "airport") return !("airportColor" in value);
  return (
    value.airportColor === undefined ||
    (typeof value.airportColor === "string" &&
      airportColors.has(value.airportColor))
  );
}

function isValidFlowerVariant(value: Record<string, unknown>): boolean {
  if (value.type !== "flower") return true;
  if (!("flowerSpecies" in value) && !("flowerColor" in value)) return true;
  if (
    typeof value.flowerSpecies !== "string" ||
    typeof value.flowerColor !== "string"
  ) {
    return false;
  }

  const species = flowerCatalog.find(
    (flower) => flower.id === value.flowerSpecies,
  );
  return (
    species !== undefined &&
    getFlowerColors(species.id).some((color) => color === value.flowerColor)
  );
}

function isTerrainFeature(value: unknown): value is TerrainFeature {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    terrainTypes.has(String(value.type)) &&
    isValidBrushShape(value.brushShape) &&
    isValidErasures(value.erasures) &&
    Array.isArray(value.points) &&
    value.points.every(isTerrainPoint)
  );
}

function isPathFeature(value: unknown): value is PathFeature {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    pathMaterials.has(String(value.material)) &&
    isValidBrushShape(value.brushShape) &&
    isValidErasures(value.erasures) &&
    Array.isArray(value.points) &&
    value.points.every(isTerrainPoint)
  );
}

function isValidBrushShape(value: unknown): boolean {
  return value === undefined || value === "circle" || value === "square";
}

function isValidErasures(value: unknown): boolean {
  return value === undefined || (
    Array.isArray(value) &&
    value.every((stroke) =>
      isRecord(stroke) &&
      typeof stroke.radius === "number" &&
      Number.isFinite(stroke.radius) &&
      stroke.radius > 0 &&
      Array.isArray(stroke.points) &&
      stroke.points.length > 0 &&
      stroke.points.every(isTerrainPoint)
    )
  );
}

function isRiverMouth(value: unknown): value is RiverMouth {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.angle === "number" &&
    Number.isFinite(value.angle) &&
    (value.rotation === undefined ||
      (typeof value.rotation === "number" && Number.isFinite(value.rotation)))
  );
}

export function isIslandDesignSnapshot(value: unknown): value is IslandDesignSnapshot {
  return (
    isRecord(value) &&
    Array.isArray(value.objects) &&
    value.objects.every(isIslandObject) &&
    Array.isArray(value.terrainFeatures) &&
    value.terrainFeatures.every(isTerrainFeature) &&
    Array.isArray(value.pathFeatures) &&
    value.pathFeatures.every(isPathFeature) &&
    (value.islandCoastline === null ||
      (Array.isArray(value.islandCoastline) &&
        value.islandCoastline.every(isTerrainPoint))) &&
    typeof value.riverLayout === "string" &&
    riverLayouts.has(value.riverLayout as RiverLayout) &&
    Array.isArray(value.riverMouths) &&
    value.riverMouths.every(isRiverMouth) &&
    (value.hiddenBeachAngle === undefined ||
      (typeof value.hiddenBeachAngle === "number" &&
        Number.isFinite(value.hiddenBeachAngle))) &&
    (value.peninsulaAngle === undefined ||
      (typeof value.peninsulaAngle === "number" &&
        Number.isFinite(value.peninsulaAngle))) &&
    (value.peninsulaRotation === undefined ||
      (typeof value.peninsulaRotation === "number" &&
        Number.isFinite(value.peninsulaRotation))) &&
    (value.houseRemodelingProgress === undefined
      ? true
      : isHouseRemodelingProgress(value.houseRemodelingProgress)) &&
    (value.produceTracker === undefined ||
      isProduceTracker(value.produceTracker))
  );
}

function isSavedIslandVersion(value: unknown): value is SavedIslandVersion {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    typeof value.createdAt === "string" &&
    Number.isFinite(Date.parse(value.createdAt)) &&
    isIslandDesignSnapshot(value.design)
  );
}

export function loadSavedIslandVersions(): SavedIslandVersion[] {
  const serializedVersions = window.localStorage.getItem(scopedName(storageKey));
  if (serializedVersions === null) return [];

  let parsedVersions: unknown;
  try {
    parsedVersions = JSON.parse(serializedVersions) as unknown;
  } catch {
    throw new Error("Saved island versions could not be parsed.");
  }

  if (
    !Array.isArray(parsedVersions) ||
    !parsedVersions.every(isSavedIslandVersion)
  ) {
    throw new Error("Saved island versions have an invalid data format.");
  }

  return parsedVersions;
}

export function persistSavedIslandVersions(
  versions: SavedIslandVersion[],
) {
  writeStudioValue("island_versions", JSON.stringify(versions));
}
