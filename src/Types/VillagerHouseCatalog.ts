export const villagerHouseShapes = [
  { id: "cottage", label: "Standard cottage" },
  { id: "zen", label: "Japanese / zen" },
  { id: "cabin", label: "Rustic cabin" },
  { id: "storybook", label: "Storybook" },
] as const;

export const sidingMaterials = [
  { id: "log", label: "Log cabin wood" },
  { id: "stone", label: "Stone" },
  { id: "stucco", label: "Stucco" },
  { id: "brick", label: "Brick" },
  { id: "tin", label: "Tin / shanty" },
  { id: "bamboo", label: "Bamboo / zen" },
  { id: "painted", label: "Painted siding" },
] as const;

export const houseColors = [
  { id: "natural", label: "Natural wood", hex: "#a77a52" },
  { id: "cream", label: "Cream", hex: "#e3d4b3" },
  { id: "white", label: "White", hex: "#eeeade" },
  { id: "terracotta", label: "Terracotta", hex: "#bd7056" },
  { id: "sage", label: "Sage", hex: "#8d9f79" },
  { id: "green", label: "Forest green", hex: "#597a56" },
  { id: "blue", label: "Sky blue", hex: "#789eb1" },
  { id: "navy", label: "Navy", hex: "#53647d" },
  { id: "pink", label: "Blush pink", hex: "#d3949b" },
  { id: "yellow", label: "Butter yellow", hex: "#d7ba63" },
  { id: "purple", label: "Lavender", hex: "#9380a8" },
  { id: "charcoal", label: "Charcoal", hex: "#55585a" },
] as const;

export const roofMaterials = [
  { id: "thatch", label: "Thatch" },
  { id: "clay-tile", label: "Clay tile" },
  { id: "wood-shingles", label: "Wooden shingles" },
  { id: "corrugated-metal", label: "Corrugated metal" },
  { id: "stone", label: "Stone" },
] as const;

export const doorStyles = [
  { id: "rounded", label: "Rounded" },
  { id: "arched", label: "Arched" },
  { id: "simple", label: "Simple" },
  { id: "wooden", label: "Wooden" },
  { id: "ornate", label: "Ornate" },
] as const;

export const doorDecorations = [
  { id: "none", label: "None" },
  { id: "wreath", label: "Seasonal wreath" },
  { id: "nameplate", label: "Nameplate" },
] as const;

export type VillagerHouseShape = (typeof villagerHouseShapes)[number]["id"];
export type SidingMaterial = (typeof sidingMaterials)[number]["id"];
export type HouseColor = (typeof houseColors)[number]["id"];
export type RoofMaterial = (typeof roofMaterials)[number]["id"];
export type DoorStyle = (typeof doorStyles)[number]["id"];
export type DoorDecoration = (typeof doorDecorations)[number]["id"];

export interface VillagerHouseDesign {
  exteriorRemodeled: boolean;
  shape: VillagerHouseShape;
  sidingMaterial: SidingMaterial;
  sidingColor: HouseColor;
  roofMaterial: RoofMaterial;
  roofColor: HouseColor;
  doorStyle: DoorStyle;
  doorColor: HouseColor;
  doorDecoration: DoorDecoration;
  interiorFurniture: string;
  interiorWallpaper: string;
  interiorFlooring: string;
  interiorLighting: string;
  interiorSoundscape: string;
}

export interface HouseRemodelingProgress {
  ownsHappyHomeParadise: boolean;
  vacationHomesCompleted: number;
  resortFacilitiesUnlocked: boolean;
}

export const defaultVillagerHouseDesign: VillagerHouseDesign = {
  exteriorRemodeled: true,
  shape: "cottage",
  sidingMaterial: "painted",
  sidingColor: "cream",
  roofMaterial: "wood-shingles",
  roofColor: "terracotta",
  doorStyle: "simple",
  doorColor: "natural",
  doorDecoration: "none",
  interiorFurniture: "",
  interiorWallpaper: "",
  interiorFlooring: "",
  interiorLighting: "",
  interiorSoundscape: "",
};

export const defaultHouseRemodelingProgress: HouseRemodelingProgress = {
  ownsHappyHomeParadise: false,
  vacationHomesCompleted: 0,
  resortFacilitiesUnlocked: false,
};
