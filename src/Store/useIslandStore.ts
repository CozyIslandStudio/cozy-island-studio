import { create } from "zustand";
import type {
  IslandObject,
  IslandDesignSnapshot,
  AirportColor,
  EraserStroke,
  PathFeature,
  RiverLayout,
  RiverMouth,
  TerrainFeature,
  TerrainPoint,
} from "../Types/IslandObject";
import {
  defaultHouseRemodelingProgress,
} from "../Types/VillagerHouseCatalog";
import { defaultProduceTracker } from "../Types/ProduceCatalog";
import type {
  HouseRemodelingProgress,
  VillagerHouseDesign,
} from "../Types/VillagerHouseCatalog";
import type { ProduceTracker } from "../Types/ProduceCatalog";

const riverLayoutAngles: Record<RiverLayout, [number, number]> = {
  east: [-0.62, 0.62],
  south: [2.2, 0.94],
  west: [2.52, 3.76],
};

export const defaultHiddenBeachAngle = -Math.PI / 2;
export const defaultPeninsulaAngle = 0;
export const defaultPeninsulaRotation = 0;

interface IslandStore {
  objects: IslandObject[];
  terrainFeatures: TerrainFeature[];
  pathFeatures: PathFeature[];
  undoStack: IslandDesignSnapshot[];
  islandCoastline: TerrainPoint[] | null;
  riverLayout: RiverLayout;
  riverMouths: RiverMouth[];
  hiddenBeachAngle: number;
  peninsulaAngle: number;
  peninsulaRotation: number;
  houseRemodelingProgress: HouseRemodelingProgress;
  produceTracker: ProduceTracker;
  selectedObjectId: string | null;
  addObject: (object: IslandObject) => void;
  addTerrainFeature: (feature: TerrainFeature) => void;
  removeTerrainFeature: (id: string) => void;
  addPathFeature: (feature: PathFeature) => void;
  removePathFeature: (id: string) => void;
  eraseFeatureSections: (
    stroke: EraserStroke,
    pathIds: string[],
    terrainIds: string[],
  ) => void;
  setIslandCoastline: (points: TerrainPoint[]) => void;
  selectObject: (id: string | null) => void;
  moveObject: (id: string, x: number, y: number) => void;
  setRiverLayout: (layout: RiverLayout) => void;
  setProduceTracker: (tracker: ProduceTracker) => void;
  setHouseRemodelingProgress: (progress: HouseRemodelingProgress) => void;
  updateVillagerHouseDesign: (id: string, design: VillagerHouseDesign) => void;
  updateAirportColor: (id: string, color: AirportColor) => void;
  moveRiverMouth: (id: string, angle: number) => void;
  moveRiverMouthRotation: (id: string, rotation: number) => void;
  moveHiddenBeach: (angle: number) => void;
  movePeninsula: (angle: number) => void;
  movePeninsulaRotation: (rotation: number) => void;
  resizeObject: (
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
    rotation?: number,
  ) => void;
  removeObject: (id: string) => void;
  undo: () => void;
  replaceDesign: (design: IslandDesignSnapshot) => void;
}

const maxUndoSteps = 50;

export function createEmptyIslandDesign(): IslandDesignSnapshot {
  return {
    objects: [],
    terrainFeatures: [],
    pathFeatures: [],
    islandCoastline: null,
    riverLayout: "south",
    riverMouths: [
      { id: "river-mouth-west", angle: 2.2, rotation: 0 },
      { id: "river-mouth-east", angle: 0.94, rotation: 0 },
    ],
    hiddenBeachAngle: defaultHiddenBeachAngle,
    peninsulaAngle: defaultPeninsulaAngle,
    peninsulaRotation: defaultPeninsulaRotation,
    houseRemodelingProgress: { ...defaultHouseRemodelingProgress },
    produceTracker: { ...defaultProduceTracker, collected: [] },
  };
}

function captureDesign(state: IslandStore): IslandDesignSnapshot {
  return {
    objects: state.objects,
    terrainFeatures: state.terrainFeatures,
    pathFeatures: state.pathFeatures,
    islandCoastline: state.islandCoastline,
    riverLayout: state.riverLayout,
    riverMouths: state.riverMouths,
    hiddenBeachAngle: state.hiddenBeachAngle,
    peninsulaAngle: state.peninsulaAngle,
    peninsulaRotation: state.peninsulaRotation,
    houseRemodelingProgress: state.houseRemodelingProgress,
    produceTracker: state.produceTracker,
  };
}

function withUndo(state: IslandStore) {
  return {
    undoStack: [
      ...state.undoStack,
      captureDesign(state),
    ].slice(-maxUndoSteps),
  };
}

export const useIslandStore = create<IslandStore>((set) => ({
  ...createEmptyIslandDesign(),
  hiddenBeachAngle: defaultHiddenBeachAngle,
  peninsulaAngle: defaultPeninsulaAngle,
  peninsulaRotation: defaultPeninsulaRotation,
  houseRemodelingProgress: { ...defaultHouseRemodelingProgress },
  produceTracker: { ...defaultProduceTracker, collected: [] },
  undoStack: [],
  selectedObjectId: null,

  addObject: (object) =>
    set((state) => ({
      ...withUndo(state),
      objects: [...state.objects, object],
      selectedObjectId: object.id,
    })),

  addTerrainFeature: (feature) =>
    set((state) => ({
      ...withUndo(state),
      terrainFeatures: [...state.terrainFeatures, feature],
    })),

  removeTerrainFeature: (id) =>
    set((state) => {
      if (!state.terrainFeatures.some((feature) => feature.id === id)) {
        return state;
      }
      return {
        ...withUndo(state),
        terrainFeatures: state.terrainFeatures.filter(
          (feature) => feature.id !== id,
        ),
      };
    }),

  addPathFeature: (feature) =>
    set((state) => ({
      ...withUndo(state),
      pathFeatures: [...state.pathFeatures, feature],
    })),

  removePathFeature: (id) =>
    set((state) => {
      if (!state.pathFeatures.some((feature) => feature.id === id)) {
        return state;
      }
      return {
        ...withUndo(state),
        pathFeatures: state.pathFeatures.filter(
          (feature) => feature.id !== id,
        ),
      };
    }),

  eraseFeatureSections: (stroke, pathIds, terrainIds) =>
    set((state) => {
      const paths = new Set(pathIds);
      const terrain = new Set(terrainIds);
      if (
        !state.pathFeatures.some((feature) => paths.has(feature.id)) &&
        !state.terrainFeatures.some((feature) => terrain.has(feature.id))
      ) {
        return state;
      }
      return {
        ...withUndo(state),
        pathFeatures: state.pathFeatures.map((feature) =>
          paths.has(feature.id)
            ? { ...feature, erasures: [...(feature.erasures ?? []), stroke] }
            : feature,
        ),
        terrainFeatures: state.terrainFeatures.map((feature) =>
          terrain.has(feature.id)
            ? { ...feature, erasures: [...(feature.erasures ?? []), stroke] }
            : feature,
        ),
      };
    }),

  setIslandCoastline: (points) =>
    set((state) => ({
      ...withUndo(state),
      islandCoastline: points,
    })),

  selectObject: (id) => set({ selectedObjectId: id }),

  moveObject: (id, x, y) =>
    set((state) => {
      const object = state.objects.find((item) => item.id === id);
      if (!object || (object.x === x && object.y === y)) return state;
      return {
        ...withUndo(state),
        objects: state.objects.map((item) =>
          item.id === id ? { ...item, x, y } : item,
        ),
      };
    }),

  moveRiverMouth: (id, angle) =>
    set((state) => {
      const riverMouth = state.riverMouths.find((item) => item.id === id);
      if (!riverMouth || riverMouth.angle === angle) return state;
      return {
        ...withUndo(state),
        riverMouths: state.riverMouths.map((item) =>
          item.id === id ? { ...item, angle } : item,
        ),
      };
    }),

  moveRiverMouthRotation: (id, rotation) =>
    set((state) => {
      const riverMouth = state.riverMouths.find((item) => item.id === id);
      if (!riverMouth || riverMouth.rotation === rotation) return state;
      return {
        ...withUndo(state),
        riverMouths: state.riverMouths.map((item) =>
          item.id === id ? { ...item, rotation } : item,
        ),
      };
    }),

  moveHiddenBeach: (angle) =>
    set((state) => {
      if (state.hiddenBeachAngle === angle) return state;
      return {
        ...withUndo(state),
        hiddenBeachAngle: angle,
      };
    }),

  movePeninsula: (angle) =>
    set((state) => {
      if (state.peninsulaAngle === angle) return state;
      return {
        ...withUndo(state),
        peninsulaAngle: angle,
      };
    }),

  movePeninsulaRotation: (rotation) =>
    set((state) => {
      if (state.peninsulaRotation === rotation) return state;
      return {
        ...withUndo(state),
        peninsulaRotation: rotation,
      };
    }),

  setRiverLayout: (layout) =>
    set((state) => {
      if (state.riverLayout === layout) return state;
      return {
        ...withUndo(state),
        riverLayout: layout,
        riverMouths: state.riverMouths.map((riverMouth, index) => ({
          ...riverMouth,
          angle: riverLayoutAngles[layout][index === 0 ? 0 : 1],
        })),
      };
    }),

  setProduceTracker: (produceTracker) =>
    set((state) => {
      if (JSON.stringify(state.produceTracker) === JSON.stringify(produceTracker)) {
        return state;
      }
      return {
        ...withUndo(state),
        produceTracker,
      };
    }),

  setHouseRemodelingProgress: (houseRemodelingProgress) =>
    set((state) => {
      if (
        state.houseRemodelingProgress.ownsHappyHomeParadise ===
          houseRemodelingProgress.ownsHappyHomeParadise &&
        state.houseRemodelingProgress.vacationHomesCompleted ===
          houseRemodelingProgress.vacationHomesCompleted &&
        state.houseRemodelingProgress.resortFacilitiesUnlocked ===
          houseRemodelingProgress.resortFacilitiesUnlocked
      ) {
        return state;
      }
      return {
        ...withUndo(state),
        houseRemodelingProgress,
      };
    }),

  updateVillagerHouseDesign: (id, design) =>
    set((state) => {
      const object = state.objects.find((item) => item.id === id);
      if (
        !object ||
        object.type !== "villager-home" ||
        JSON.stringify(object.villagerHouseDesign) === JSON.stringify(design)
      ) {
        return state;
      }
      return {
        ...withUndo(state),
        objects: state.objects.map((item) =>
          item.id === id ? { ...item, villagerHouseDesign: design } : item,
        ),
      };
    }),

  updateAirportColor: (id, color) =>
    set((state) => {
      const object = state.objects.find((item) => item.id === id);
      if (
        !object ||
        object.type !== "airport" ||
        object.airportColor === color
      ) {
        return state;
      }

      return {
        ...withUndo(state),
        objects: state.objects.map((item) =>
          item.id === id ? { ...item, airportColor: color } : item,
        ),
      };
    }),

  resizeObject: (id, x, y, width, height, rotation) =>
    set((state) => {
      const object = state.objects.find((item) => item.id === id);
      if (
        !object ||
        (object.x === x &&
          object.y === y &&
          object.width === width &&
          object.height === height &&
          (rotation === undefined || object.rotation === rotation))
      ) {
        return state;
      }
      return {
        ...withUndo(state),
        objects: state.objects.map((item) =>
          item.id === id
            ? {
                ...item,
                x,
                y,
                width,
                height,
                ...(rotation === undefined ? {} : { rotation }),
              }
            : item,
        ),
      };
    }),

  removeObject: (id) =>
    set((state) => {
      if (!state.objects.some((object) => object.id === id)) return state;
      return {
        ...withUndo(state),
        objects: state.objects.filter((object) => object.id !== id),
        selectedObjectId:
          state.selectedObjectId === id ? null : state.selectedObjectId,
      };
    }),

  undo: () =>
    set((state) => {
      if (state.undoStack.length === 0) return state;
      const previous = state.undoStack[state.undoStack.length - 1];
      return {
        ...previous,
        selectedObjectId: null,
        undoStack: state.undoStack.slice(0, -1),
      };
    }),

  replaceDesign: (design) =>
    set({
      ...design,
      houseRemodelingProgress:
        design.houseRemodelingProgress ?? {
          ...defaultHouseRemodelingProgress,
        },
      produceTracker: design.produceTracker
        ? {
            ...design.produceTracker,
            collected: [...design.produceTracker.collected],
          }
        : { ...defaultProduceTracker, collected: [] },
      hiddenBeachAngle:
        design.hiddenBeachAngle ?? defaultHiddenBeachAngle,
      peninsulaAngle: design.peninsulaAngle ?? defaultPeninsulaAngle,
      peninsulaRotation:
        design.peninsulaRotation ?? defaultPeninsulaRotation,
      selectedObjectId: null,
      undoStack: [],
    }),
}));
