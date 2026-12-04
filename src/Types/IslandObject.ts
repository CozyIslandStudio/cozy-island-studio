import type { FlowerColor, FlowerSpecies } from "./FlowerCatalog";
import type {
  HouseRemodelingProgress,
  VillagerHouseDesign,
} from "./VillagerHouseCatalog";
import type {
  FruitTreeType,
  ProduceId,
  ProduceTracker,
} from "./ProduceCatalog";

export type BuildingType =
  | "nooks-cranny"
  | "resident-services"
  | "museum"
  | "able-sisters"
  | "hotel"
  | "airport";
export type AirportColor = "yellow" | "blue" | "green" | "orange";
export const objectPlacementLimits = {
  bridge: 10,
  incline: 10,
  "villager-home": 10,
  "player-home": 8,
  dock: 1,
  "nooks-cranny": 1,
  "resident-services": 1,
  museum: 1,
  "able-sisters": 1,
  hotel: 1,
  airport: 1,
} as const;
export type IslandObjectType =
  | "tree"
  | "flower"
  | "villager-home"
  | "player-home"
  | "campsite"
  | "dock"
  | "bridge"
  | "incline"
  | BuildingType
  | "rock"
  | "produce";

export function getObjectPlacementLimit(
  objectType: IslandObjectType,
): number | null {
  switch (objectType) {
    case "bridge":
    case "incline":
    case "villager-home":
    case "player-home":
    case "dock":
    case "nooks-cranny":
    case "resident-services":
    case "museum":
    case "able-sisters":
    case "hotel":
    case "airport":
      return objectPlacementLimits[objectType];
    default:
      return null;
  }
}

export type TerrainType =
  | "river"
  | "pond"
  | "waterfall"
  | "cliff"
  | "cliff-low"
  | "cliff-high";
export type PathMaterialType = "dirt" | "brick" | "stone";
export type BrushShape = "circle" | "square";
export type EraserMode = "feature" | "brush";
export type RockSize = "small" | "large";
export type RiverLayout = "east" | "south" | "west";
export type IslandTool =
  | IslandObjectType
  | "select"
  | "terrain"
  | "shape"
  | "buildings"
  | "path"
  | "eraser";

export interface IslandObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: IslandObjectType;
  rotation?: number;
  flowerSpecies?: FlowerSpecies;
  flowerColor?: FlowerColor;
  fruitTreeType?: FruitTreeType;
  produceId?: ProduceId;
  rockSize?: RockSize;
  airportColor?: AirportColor;
  villagerHouseDesign?: VillagerHouseDesign;
}

export interface TerrainPoint {
  x: number;
  y: number;
}

export interface EraserStroke {
  points: TerrainPoint[];
  radius: number;
}

export interface TerrainFeature {
  id: string;
  type: TerrainType;
  points: TerrainPoint[];
  brushShape?: BrushShape;
  erasures?: EraserStroke[];
}

export interface PathFeature {
  id: string;
  material: PathMaterialType;
  points: TerrainPoint[];
  brushShape?: BrushShape;
  erasures?: EraserStroke[];
}

export interface IslandDesignSnapshot {
  objects: IslandObject[];
  terrainFeatures: TerrainFeature[];
  pathFeatures: PathFeature[];
  islandCoastline: TerrainPoint[] | null;
  riverLayout: RiverLayout;
  riverMouths: RiverMouth[];
  hiddenBeachAngle?: number;
  peninsulaAngle?: number;
  peninsulaRotation?: number;
  houseRemodelingProgress?: HouseRemodelingProgress;
  produceTracker?: ProduceTracker;
}

export interface SavedIslandVersion {
  id: string;
  name: string;
  createdAt: string;
  design: IslandDesignSnapshot;
}

export interface RiverMouth {
  id: string;
  angle: number;
  rotation?: number;
}
