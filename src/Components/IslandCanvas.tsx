import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Circle,
  Ellipse,
  Group,
  Layer,
  Line,
  Rect,
  Shape,
  Stage,
  Text,
  Transformer,
} from "react-konva";
import { LocateFixed, ZoomIn, ZoomOut } from "lucide-react";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Context as KonvaContext } from "konva/lib/Context";
import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import type { Transformer as KonvaTransformer } from "konva/lib/shapes/Transformer";
import type {
  FruitTreeType,
  ProduceId,
} from "../Types/ProduceCatalog";
import { useIslandStore } from "../Store/useIslandStore";
import type { FlowerColor, FlowerSpecies } from "../Types/FlowerCatalog";
import { getObjectPlacementLimit } from "../Types/IslandObject";
import { houseColors } from "../Types/VillagerHouseCatalog";
import { getSquareBrushPolygons } from "../Utils/brushGeometry";
import type {
  HouseColor,
  VillagerHouseDesign,
  VillagerHouseShape,
} from "../Types/VillagerHouseCatalog";
import type {
  AirportColor,
  BrushShape,
  BuildingType,
  EraserMode,
  EraserStroke,
  IslandObjectType,
  IslandTool,
  PathFeature,
  PathMaterialType,
  RockSize,
  TerrainFeature,
  TerrainPoint,
  TerrainType,
} from "../Types/IslandObject";

interface IslandCanvasProps {
  islandName: string;
  selectedTool: IslandTool;
  selectedTerrainType: TerrainType;
  terrainBrushShape: BrushShape | undefined;
  selectedBuildingType: BuildingType;
  selectedAirportColor: AirportColor;
  selectedPathMaterial: PathMaterialType;
  pathBrushShape: BrushShape;
  eraserMode: EraserMode;
  selectedFlowerSpecies: FlowerSpecies;
  selectedFlowerColor: FlowerColor;
  selectedFruitTreeType: FruitTreeType;
  selectedProduceId: ProduceId;
  selectedRockSize: RockSize;
  houseRemodelingUnlocked: boolean;
  villagerHouseDesign: VillagerHouseDesign;
}

const blockSize = 144;
const rows = ["A", "B", "C", "D", "E", "F"];
const columns = ["1", "2", "3", "4", "5", "6", "7"];
const tilesPerAcre = 16;
const tileCountWidth = columns.length * tilesPerAcre;
const tileCountHeight = rows.length * tilesPerAcre;
const mapWidth = columns.length * blockSize;
const mapHeight = rows.length * blockSize;
const minScale = 0.4;
const maxScale = 2.5;
const worldUnitsPerTile = blockSize / 16;
const minObjectWidth = worldUnitsPerTile;
const minObjectHeight = worldUnitsPerTile;
const eraserRadius = 14;
const islandCenterX = mapWidth / 2;
const islandCenterY = mapHeight / 2;
const coastRadius = Math.min(mapWidth, mapHeight) * 0.405;
const landRatio = 0.85;
const hiddenBeachWidthTiles = 5;
const hiddenBeachDepthTiles = 3;
const hiddenBeachHalfWidth = Math.atan(
  (hiddenBeachWidthTiles * worldUnitsPerTile) / (2 * coastRadius),
);
const hiddenBeachDepth = hiddenBeachDepthTiles * worldUnitsPerTile;
const peninsulaWidthTiles = 3.5;
const peninsulaHalfWidth = (peninsulaWidthTiles * worldUnitsPerTile) / 2;
const peninsulaOceanLength = 2.5 * worldUnitsPerTile;
const peninsulaBaseOverlap = 12;
const shoreRotationLimit = (25 * Math.PI) / 180;
const northSideStartAngle = (-3 * Math.PI) / 4;
const northSideEndAngle = -Math.PI / 4;
const peninsulaNorthClearance = 0.08;
const hiddenBeachMinAngle =
  northSideStartAngle + hiddenBeachHalfWidth + 0.05;
const hiddenBeachMaxAngle =
  northSideEndAngle - hiddenBeachHalfWidth - 0.05;
const hiddenBeachArcSteps = 16;
const northRockArcSteps = 48;
const islandBoundarySteps = 120;
const coastlineHandleStep = 5;
const coastlineInfluenceRadius = 10;
const stretchHandleAngles = Array.from(
  { length: 8 },
  (_, index) => (index * Math.PI) / 4,
);
const coastlineHandleIndices = Array.from(
  { length: islandBoundarySteps / coastlineHandleStep },
  (_, index) => index * coastlineHandleStep,
).filter((index) => index % 15 !== 0);

const objectVisuals: Record<
  IslandObjectType,
  { emoji: string }
> = {
  tree: { emoji: "🌳" },
  flower: { emoji: "🌷" },
  "villager-home": { emoji: "🏠" },
  "player-home": { emoji: "🏡" },
  campsite: { emoji: "🏕️" },
  dock: { emoji: "" },
  produce: { emoji: "" },
  bridge: { emoji: "🌉" },
  incline: { emoji: "🪜" },
  "nooks-cranny": { emoji: "🏪" },
  "resident-services": { emoji: "🏛️" },
  museum: { emoji: "🏛️" },
  "able-sisters": { emoji: "👗" },
  hotel: { emoji: "🏨" },
  airport: { emoji: "🛫" },
  rock: { emoji: "" },
};

const flowerPetalColors: Record<FlowerColor, string> = {
  red: "#e56869",
  white: "#fffdf2",
  yellow: "#f2d45a",
  orange: "#ee9a4c",
  pink: "#e592b7",
  purple: "#9879c4",
  black: "#34363d",
  blue: "#70a9df",
  gold: "#e5bd45",
  green: "#7ebc70",
};

const houseRoofPoints: Record<VillagerHouseShape, number[]> = {
  cottage: [-19, 1, 0, -21, 19, 1, 15, 2, -15, 2],
  zen: [-19, 1, -16, -9, -8, -16, 0, -13, 8, -16, 16, -9, 19, 1],
  cabin: [-20, 1, -17, -8, -10, -8, 0, -22, 10, -8, 17, -8, 20, 1],
  storybook: [-19, 1, -19, -10, -10, -10, 0, -22, 9, -10, 17, -10, 20, 1],
};

function getHouseColor(color: HouseColor) {
  return houseColors.find((option) => option.id === color)?.hex ?? "#e3d4b3";
}

function CottageHomeVisual({
  width,
  height,
  isPlayerHome,
}: {
  width: number;
  height: number;
  isPlayerHome: boolean;
}) {
  const siding = isPlayerHome ? "#e5dfc2" : "#eddcc2";
  const roof = isPlayerHome ? "#71899a" : "#b97870";
  const roofShadow = isPlayerHome ? "#4c6675" : "#86564f";

  return (
    <Group x={-width / 2} y={-height / 2} listening={false}>
      <Line
        points={[
          width * 0.5,
          height * 0.76,
          width * 0.47,
          height * 0.84,
          width * 0.57,
          height * 0.91,
          width * 0.54,
          height * 1.02,
        ]}
        stroke="#b8ad96"
        strokeWidth={width * 0.1}
        lineCap="round"
        lineJoin="round"
        tension={0.45}
      />
      <Line
        points={[
          width * 0.5,
          height * 0.77,
          width * 0.47,
          height * 0.84,
          width * 0.57,
          height * 0.91,
          width * 0.54,
          height * 1.02,
        ]}
        stroke="#d8cfb9"
        strokeWidth={width * 0.065}
        lineCap="round"
        lineJoin="round"
        tension={0.45}
      />
      {[0, 1, 2, 3].map((index) => {
        const stonePositions = [
          [0.49, 0.84],
          [0.51, 0.9],
          [0.56, 0.95],
          [0.54, 1],
        ];
        const [stoneX, stoneY] = stonePositions[index];
        return (
          <Ellipse
            key={`cottage-path-stone-${index}`}
            x={width * stoneX}
            y={height * stoneY}
            radiusX={width * 0.045}
            radiusY={height * 0.025}
            fill={index % 2 === 0 ? "#e5ddc9" : "#c9c1ad"}
            stroke="#a79b84"
            strokeWidth={1}
          />
        );
      })}
      <Ellipse
        x={width * 0.5}
        y={height * 0.86}
        radiusX={width * 0.4}
        radiusY={height * 0.07}
        fill="#53604b"
        opacity={0.2}
      />
      <Rect
        x={width * 0.16}
        y={height * 0.4}
        width={width * 0.68}
        height={height * 0.42}
        fill={siding}
        stroke="#665347"
        strokeWidth={2}
        cornerRadius={2}
      />
      <Line
        points={[
          width * 0.19,
          height * 0.42,
          width * 0.5,
          height * 0.18,
          width * 0.81,
          height * 0.42,
        ]}
        closed
        fill={siding}
        stroke="#665347"
        strokeWidth={1.5}
        lineJoin="round"
      />
      <Rect
        x={width * 0.15}
        y={height * 0.78}
        width={width * 0.7}
        height={height * 0.07}
        fill="#b9a78a"
        stroke="#77634e"
        strokeWidth={1}
      />
      <Line
        points={[
          width * 0.07,
          height * 0.43,
          width * 0.5,
          height * 0.06,
          width * 0.93,
          height * 0.43,
          width * 0.84,
          height * 0.48,
          width * 0.5,
          height * 0.2,
          width * 0.16,
          height * 0.48,
        ]}
        closed
        fill={roof}
        stroke={roofShadow}
        strokeWidth={2}
        lineJoin="round"
      />
      {[0.3, 0.42, 0.58, 0.7].map((fraction) => (
        <Line
          key={`cottage-roof-shingle-${fraction}`}
          points={[
            width * fraction,
            height * (0.25 + Math.abs(0.5 - fraction) * 0.5),
            width * (0.5 + (fraction - 0.5) * 0.82),
            height * 0.42,
          ]}
          stroke={roofShadow}
          strokeWidth={1}
          opacity={0.65}
        />
      ))}
      <Line
        points={[
          width * 0.08,
          height * 0.43,
          width * 0.92,
          height * 0.43,
        ]}
        stroke="#f1dfbf"
        strokeWidth={2}
        lineCap="round"
      />
      <Rect
        x={width * 0.22}
        y={height * 0.51}
        width={width * 0.17}
        height={height * 0.15}
        fill="#b8d5d1"
        stroke="#70594a"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.61}
        y={height * 0.51}
        width={width * 0.17}
        height={height * 0.15}
        fill="#b8d5d1"
        stroke="#70594a"
        strokeWidth={1.5}
      />
      {[0.305, 0.695].map((fraction) => (
        <Group key={`cottage-window-cross-${fraction}`}>
          <Line
            points={[
              width * fraction,
              height * 0.515,
              width * fraction,
              height * 0.655,
            ]}
            stroke="#f4ead7"
            strokeWidth={1.5}
          />
          <Line
            points={[
              width * (fraction - 0.08),
              height * 0.585,
              width * (fraction + 0.08),
              height * 0.585,
            ]}
            stroke="#f4ead7"
            strokeWidth={1.5}
          />
        </Group>
      ))}
      {[0.305, 0.695].map((fraction, index) => (
        <Group key={`cottage-flower-box-${fraction}`}>
          <Rect
            x={width * (fraction - 0.1)}
            y={height * 0.665}
            width={width * 0.2}
            height={height * 0.045}
            fill="#946449"
            stroke="#674a39"
            strokeWidth={1}
          />
          {[0.22, 0.28, 0.34, 0.4].map((petalX, petalIndex) => (
            <Circle
              key={`cottage-flower-${fraction}-${petalIndex}`}
              x={width * (fraction - 0.1 + petalX)}
              y={height * 0.65}
              radius={height * 0.022}
              fill={
                index === 0
                  ? petalIndex % 2 === 0
                    ? "#d9879d"
                    : "#e7bc58"
                  : petalIndex % 2 === 0
                    ? "#e7bc58"
                    : "#d9879d"
              }
            />
          ))}
          <Line
            points={[
              width * (fraction - 0.1),
              height * 0.68,
              width * (fraction + 0.1),
              height * 0.68,
            ]}
            stroke="#6b8c5c"
            strokeWidth={1}
          />
        </Group>
      ))}
      <Rect
        x={width * 0.435}
        y={height * 0.57}
        width={width * 0.13}
        height={height * 0.25}
        fill={isPlayerHome ? "#6d5845" : "#80583f"}
        stroke="#4f3d32"
        strokeWidth={1.5}
        cornerRadius={2}
      />
      <Rect
        x={width * 0.455}
        y={height * 0.59}
        width={width * 0.09}
        height={height * 0.09}
        fill="#c4ddd4"
        stroke="#ebdfc8"
        strokeWidth={1}
      />
      <Circle
        x={width * 0.535}
        y={height * 0.73}
        radius={height * 0.012}
        fill="#e9c76b"
      />
      {[0.17, 0.83].map((fraction) => (
        <Group key={`cottage-vine-${fraction}`}>
          <Line
            points={[
              width * fraction,
              height * 0.78,
              width * (fraction + (fraction < 0.5 ? 0.025 : -0.025)),
              height * 0.68,
              width * fraction,
              height * 0.59,
              width * (fraction + (fraction < 0.5 ? 0.025 : -0.025)),
              height * 0.49,
            ]}
            stroke="#608259"
            strokeWidth={2}
            lineCap="round"
            tension={0.4}
          />
          {[0.72, 0.63, 0.54].map((leafY, index) => (
            <Ellipse
              key={`cottage-vine-leaf-${fraction}-${index}`}
              x={width * (fraction + (index % 2 === 0 ? 0.025 : -0.025))}
              y={height * leafY}
              radiusX={width * 0.025}
              radiusY={height * 0.018}
              fill={index % 2 === 0 ? "#71956b" : "#89a77a"}
              rotation={fraction < 0.5 ? -25 : 25}
            />
          ))}
        </Group>
      ))}
      {isPlayerHome && (
        <>
          <Rect
            x={width * 0.75}
            y={height * 0.08}
            width={width * 0.1}
            height={height * 0.2}
            fill="#c9b99b"
            stroke="#665347"
            strokeWidth={1.5}
          />
          <Rect
            x={width * 0.73}
            y={height * 0.06}
            width={width * 0.14}
            height={height * 0.04}
            fill="#8f7761"
            stroke="#665347"
            strokeWidth={1}
          />
          <Line
            points={[
              width * 0.38,
              height * 0.59,
              width * 0.5,
              height * 0.49,
              width * 0.62,
              height * 0.59,
            ]}
            closed
            fill="#dec9a7"
            stroke="#6d5542"
            strokeWidth={1.5}
            lineJoin="round"
          />
          <Line
            points={[
              width * 0.4,
              height * 0.6,
              width * 0.6,
              height * 0.6,
            ]}
            stroke="#80654b"
            strokeWidth={1.5}
          />
          <Rect
            x={width * 0.39}
            y={height * 0.6}
            width={width * 0.025}
            height={height * 0.21}
            fill="#e8d6b7"
            stroke="#80654b"
            strokeWidth={0.8}
          />
          <Rect
            x={width * 0.585}
            y={height * 0.6}
            width={width * 0.025}
            height={height * 0.21}
            fill="#e8d6b7"
            stroke="#80654b"
            strokeWidth={0.8}
          />
          <Circle
            x={width * 0.61}
            y={height * 0.64}
            radius={height * 0.025}
            fill="#f3d16b"
            stroke="#8c704a"
            strokeWidth={0.8}
          />
          <Line
            points={[
              width * 0.4,
              height * 0.86,
              width * 0.6,
              height * 0.86,
            ]}
            stroke="#9c8565"
            strokeWidth={2}
            lineCap="round"
          />
        </>
      )}
    </Group>
  );
}

function ResidentServicesVisual({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  const bodyX = width * 0.1;
  const bodyWidth = width * 0.8;
  const bodyTop = height * 0.34;
  const bodyHeight = height * 0.56;
  const windowY = height * 0.49;
  const windowWidth = width * 0.23;
  const windowHeight = height * 0.2;
  const windowXs = [width * 0.17, width * 0.6];
  const doorX = width * 0.43;
  const doorWidth = width * 0.14;
  const doorY = height * 0.64;
  const doorHeight = height * 0.26;

  return (
    <Group x={-width / 2} y={-height / 2} listening={false}>
      <Ellipse
        x={width / 2}
        y={height * 0.91}
        radiusX={width * 0.45}
        radiusY={height * 0.055}
        fill="#556148"
        opacity={0.28}
      />
      <Rect
        x={bodyX}
        y={bodyTop}
        width={bodyWidth}
        height={bodyHeight}
        fill="#b9664e"
        stroke="#713f36"
        strokeWidth={2}
        cornerRadius={2}
      />
      {[0.43, 0.74, 0.85].map((fraction) => (
        <Line
          key={`brick-row-${fraction}`}
          points={[
            bodyX + 2,
            height * fraction,
            bodyX + bodyWidth - 2,
            height * fraction,
          ]}
          stroke="#d88a70"
          strokeWidth={1}
          opacity={0.76}
          listening={false}
        />
      ))}
      {[0.3, 0.51, 0.71].map((fraction) => (
        <Line
          key={`brick-joint-${fraction}`}
          points={[
            width * fraction,
            height * 0.43,
            width * fraction,
            height * 0.48,
          ]}
          stroke="#854a3d"
          strokeWidth={1}
          listening={false}
        />
      ))}
      {[0.24, 0.69].map((fraction, index) => {
        const x = windowXs[index];
        return (
          <Group key={`services-window-${fraction}`}>
            <Rect
              x={x - 2}
              y={windowY - 2}
              width={windowWidth + 4}
              height={windowHeight + 4}
              fill="#f3e7c7"
              stroke="#6b4937"
              strokeWidth={1.5}
            />
            <Rect
              x={x}
              y={windowY}
              width={windowWidth}
              height={windowHeight}
              fill="#b9d9d4"
              stroke="#627e76"
              strokeWidth={1}
            />
            <Line
              points={[
                x + windowWidth / 2,
                windowY,
                x + windowWidth / 2,
                windowY + windowHeight,
              ]}
              stroke="#f4ecd8"
              strokeWidth={2}
            />
            <Line
              points={[
                x,
                windowY + windowHeight * 0.55,
                x + windowWidth,
                windowY + windowHeight * 0.55,
              ]}
              stroke="#f4ecd8"
              strokeWidth={2}
            />
            <Line
              points={[
                x + 3,
                windowY + 3,
                x + windowWidth * 0.34,
                windowY + 3,
              ]}
              stroke="#eef8e9"
              strokeWidth={1.5}
            />
          </Group>
        );
      })}
      <Rect
        x={doorX}
        y={doorY}
        width={doorWidth}
        height={doorHeight}
        fill="#76523a"
        stroke="#4d382b"
        strokeWidth={2}
        cornerRadius={2}
      />
      <Rect
        x={doorX + doorWidth * 0.2}
        y={doorY + doorHeight * 0.1}
        width={doorWidth * 0.6}
        height={doorHeight * 0.34}
        fill="#b9d9d4"
        stroke="#e9dcc0"
        strokeWidth={1}
      />
      <Circle
        x={doorX + doorWidth * 0.78}
        y={doorY + doorHeight * 0.72}
        radius={2}
        fill="#e6c46e"
      />
      <Rect
        x={width * 0.435}
        y={height * 0.43}
        width={width * 0.13}
        height={height * 0.09}
        fill="#f0dfb3"
        stroke="#69503b"
        strokeWidth={1.5}
        cornerRadius={2}
      />
      <Circle
        x={width / 2}
        y={height * 0.475}
        radius={height * 0.025}
        fill="#66865a"
      />
      <Text
        x={width / 2 - height * 0.015}
        y={height * 0.458}
        width={height * 0.03}
        height={height * 0.035}
        text="i"
        fontSize={height * 0.035}
        fontStyle="bold"
        fill="#fff9e8"
        align="center"
        verticalAlign="middle"
      />
      {[width * 0.14, width * 0.86].map((x) => (
        <Group key={`services-plant-${x}`}>
          <Ellipse
            x={x}
            y={height * 0.78}
            radiusX={width * 0.03}
            radiusY={height * 0.075}
            fill="#568059"
          />
          <Ellipse
            x={x - width * 0.025}
            y={height * 0.8}
            radiusX={width * 0.025}
            radiusY={height * 0.055}
            fill="#749a67"
          />
          <Rect
            x={x - width * 0.045}
            y={height * 0.83}
            width={width * 0.09}
            height={height * 0.07}
            fill="#9d6946"
            stroke="#694835"
            strokeWidth={1}
            cornerRadius={2}
          />
        </Group>
      ))}
      <Line
        points={[
          width * 0.04,
          height * 0.37,
          width / 2,
          height * 0.045,
          width * 0.96,
          height * 0.37,
          width * 0.91,
          height * 0.415,
          width * 0.09,
          height * 0.415,
        ]}
        closed
        fill="#55764e"
        stroke="#344d37"
        strokeWidth={3}
        lineJoin="round"
      />
      <Line
        points={[
          width * 0.06,
          height * 0.375,
          width * 0.94,
          height * 0.375,
        ]}
        stroke="#92aa71"
        strokeWidth={3}
        lineCap="round"
      />
    </Group>
  );
}

function NooksCrannyVisual({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Group x={-width / 2} y={-height / 2} listening={false}>
      <Ellipse
        x={width * 0.5}
        y={height * 0.92}
        radiusX={width * 0.44}
        radiusY={height * 0.06}
        fill="#584632"
        opacity={0.25}
      />
      <Rect
        x={width * 0.08}
        y={height * 0.33}
        width={width * 0.84}
        height={height * 0.56}
        fill="#b98352"
        stroke="#654832"
        strokeWidth={2}
        cornerRadius={2}
      />
      <Line
        points={[
          width * 0.04,
          height * 0.35,
          width * 0.16,
          height * 0.12,
          width * 0.84,
          height * 0.12,
          width * 0.96,
          height * 0.35,
          width * 0.9,
          height * 0.4,
          width * 0.1,
          height * 0.4,
        ]}
        closed
        fill="#79513a"
        stroke="#4e392d"
        strokeWidth={2}
        lineJoin="round"
      />
      {[0.25, 0.5, 0.75].map((fraction) => (
        <Line
          key={`nooks-roof-seam-${fraction}`}
          points={[
            width * fraction,
            height * 0.15,
            width * (0.5 + (fraction - 0.5) * 0.85),
            height * 0.34,
          ]}
          stroke="#9a704e"
          strokeWidth={1.2}
        />
      ))}
      <Rect
        x={width * 0.28}
        y={height * 0.25}
        width={width * 0.44}
        height={height * 0.12}
        fill="#f3d9a8"
        stroke="#634632"
        strokeWidth={1.5}
        cornerRadius={2}
      />
      <Text
        x={width * 0.29}
        y={height * 0.265}
        width={width * 0.42}
        height={height * 0.08}
        text="NOOK'S"
        fontSize={height * 0.09}
        fontStyle="bold"
        fill="#62442f"
        align="center"
        verticalAlign="middle"
      />
      <Rect
        x={width * 0.13}
        y={height * 0.41}
        width={width * 0.74}
        height={height * 0.1}
        fill="#e9c66e"
        stroke="#765638"
        strokeWidth={1}
      />
      {[0.22, 0.4, 0.58, 0.76].map((fraction, index) => (
        <Rect
          key={`nooks-awning-stripe-${fraction}`}
          x={width * fraction}
          y={height * 0.42}
          width={width * 0.09}
          height={height * 0.08}
          fill={index % 2 === 0 ? "#f8e6b7" : "#c86f52"}
        />
      ))}
      <Rect
        x={width * 0.15}
        y={height * 0.53}
        width={width * 0.27}
        height={height * 0.23}
        fill="#b9d8d1"
        stroke="#684e39"
        strokeWidth={2}
      />
      <Rect
        x={width * 0.18}
        y={height * 0.62}
        width={width * 0.08}
        height={height * 0.1}
        fill="#e5a15e"
        stroke="#9b6240"
        strokeWidth={1}
      />
      <Rect
        x={width * 0.29}
        y={height * 0.58}
        width={width * 0.09}
        height={height * 0.14}
        fill="#829a64"
        stroke="#556947"
        strokeWidth={1}
      />
      <Rect
        x={width * 0.59}
        y={height * 0.53}
        width={width * 0.25}
        height={height * 0.23}
        fill="#b9d8d1"
        stroke="#684e39"
        strokeWidth={2}
      />
      <Line
        points={[
          width * 0.59,
          height * 0.64,
          width * 0.84,
          height * 0.64,
        ]}
        stroke="#e9e1c7"
        strokeWidth={2}
      />
      <Rect
        x={width * 0.45}
        y={height * 0.58}
        width={width * 0.11}
        height={height * 0.31}
        fill="#80553a"
        stroke="#4e392d"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.47}
        y={height * 0.61}
        width={width * 0.07}
        height={height * 0.1}
        fill="#bddbd4"
        stroke="#e9d8b5"
        strokeWidth={1}
      />
      <Circle
        x={width * 0.535}
        y={height * 0.77}
        radius={1.3}
        fill="#edc65e"
      />
      {[0.13, 0.86].map((fraction, index) => (
        <Group key={`nooks-crate-${fraction}`}>
          <Rect
            x={width * fraction}
            y={height * 0.78}
            width={width * 0.11}
            height={height * 0.1}
            fill={index === 0 ? "#a66b43" : "#708b58"}
            stroke="#60452f"
            strokeWidth={1}
          />
          <Line
            points={[
              width * fraction,
              height * 0.83,
              width * (fraction + 0.11),
              height * 0.83,
            ]}
            stroke="#d3a16a"
            strokeWidth={1}
          />
        </Group>
      ))}
    </Group>
  );
}

function AbleSistersVisual({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Group x={-width / 2} y={-height / 2} listening={false}>
      <Ellipse
        x={width * 0.5}
        y={height * 0.92}
        radiusX={width * 0.44}
        radiusY={height * 0.06}
        fill="#57414e"
        opacity={0.24}
      />
      <Rect
        x={width * 0.1}
        y={height * 0.31}
        width={width * 0.8}
        height={height * 0.58}
        fill="#e6d3bd"
        stroke="#695347"
        strokeWidth={2}
        cornerRadius={2}
      />
      <Line
        points={[
          width * 0.06,
          height * 0.34,
          width * 0.16,
          height * 0.13,
          width * 0.84,
          height * 0.13,
          width * 0.94,
          height * 0.34,
          width * 0.89,
          height * 0.39,
          width * 0.11,
          height * 0.39,
        ]}
        closed
        fill="#8d5968"
        stroke="#5c3c4b"
        strokeWidth={2}
        lineJoin="round"
      />
      {[0.25, 0.5, 0.75].map((fraction) => (
        <Line
          key={`able-roof-seam-${fraction}`}
          points={[
            width * fraction,
            height * 0.16,
            width * (0.5 + (fraction - 0.5) * 0.86),
            height * 0.34,
          ]}
          stroke="#bb8290"
          strokeWidth={1}
        />
      ))}
      <Rect
        x={width * 0.22}
        y={height * 0.25}
        width={width * 0.56}
        height={height * 0.12}
        fill="#f8e9d5"
        stroke="#6b4d51"
        strokeWidth={1.5}
        cornerRadius={2}
      />
      <Text
        x={width * 0.24}
        y={height * 0.265}
        width={width * 0.52}
        height={height * 0.08}
        text="ABLE SISTERS"
        fontSize={height * 0.07}
        fontStyle="bold"
        fill="#684653"
        align="center"
        verticalAlign="middle"
      />
      <Rect
        x={width * 0.15}
        y={height * 0.41}
        width={width * 0.7}
        height={height * 0.09}
        fill="#e8b3a5"
        stroke="#8a5c5a"
        strokeWidth={1}
      />
      {[0.2, 0.34, 0.48, 0.62, 0.76].map((fraction, index) => (
        <Rect
          key={`able-awning-stripe-${fraction}`}
          x={width * fraction}
          y={height * 0.42}
          width={width * 0.07}
          height={height * 0.07}
          fill={index % 2 === 0 ? "#f7e5d6" : "#9c6470"}
        />
      ))}
      {[0.16, 0.62].map((fraction, index) => (
        <Group key={`able-display-${fraction}`}>
          <Rect
            x={width * fraction}
            y={height * 0.53}
            width={width * 0.22}
            height={height * 0.25}
            fill="#c4d9d4"
            stroke="#70544d"
            strokeWidth={2}
          />
          <Line
            points={[
              width * (fraction + 0.03),
              height * 0.58,
              width * (fraction + 0.19),
              height * 0.58,
            ]}
            stroke="#edf1df"
            strokeWidth={1}
          />
          <Line
            points={[
              width * (fraction + 0.11),
              height * 0.59,
              width * (fraction + 0.11),
              height * 0.74,
            ]}
            stroke="#edf1df"
            strokeWidth={1}
          />
          <Line
            points={[
              width * (fraction + 0.06),
              height * 0.62,
              width * (fraction + 0.04),
              height * 0.66,
              width * (fraction + 0.07),
              height * 0.7,
              width * (fraction + 0.15),
              height * 0.7,
              width * (fraction + 0.18),
              height * 0.66,
              width * (fraction + 0.16),
              height * 0.62,
            ]}
            closed
            fill={index === 0 ? "#d48b78" : "#738c73"}
            stroke="#6d6258"
            strokeWidth={1}
            lineJoin="round"
          />
        </Group>
      ))}
      <Rect
        x={width * 0.43}
        y={height * 0.58}
        width={width * 0.14}
        height={height * 0.31}
        fill="#805a4c"
        stroke="#59433c"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.45}
        y={height * 0.61}
        width={width * 0.1}
        height={height * 0.1}
        fill="#c4d9d4"
        stroke="#f0ddc8"
        strokeWidth={1}
      />
      <Circle
        x={width * 0.54}
        y={height * 0.78}
        radius={1.3}
        fill="#edc66a"
      />
      {[0.19, 0.81].map((fraction, index) => (
        <Group key={`able-flower-box-${fraction}`}>
          <Rect
            x={width * (fraction - 0.055)}
            y={height * 0.82}
            width={width * 0.11}
            height={height * 0.06}
            fill="#9b694c"
            stroke="#6d4b3b"
            strokeWidth={1}
          />
          <Circle
            x={width * fraction}
            y={height * 0.79}
            radius={height * 0.035}
            fill={index === 0 ? "#d889a4" : "#e2b64f"}
          />
          <Line
            points={[
              width * fraction,
              height * 0.78,
              width * fraction,
              height * 0.84,
            ]}
            stroke="#5c8053"
            strokeWidth={1.5}
          />
        </Group>
      ))}
    </Group>
  );
}

function MuseumVisual({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Group x={-width / 2} y={-height / 2} listening={false}>
      <Ellipse
        x={width * 0.5}
        y={height * 0.93}
        radiusX={width * 0.45}
        radiusY={height * 0.055}
        fill="#4d4a43"
        opacity={0.25}
      />
      <Rect
        x={width * 0.1}
        y={height * 0.38}
        width={width * 0.8}
        height={height * 0.48}
        fill="#b6b4a9"
        stroke="#65645c"
        strokeWidth={2}
      />
      <Line
        points={[
          width * 0.07,
          height * 0.38,
          width * 0.5,
          height * 0.1,
          width * 0.93,
          height * 0.38,
        ]}
        closed
        fill="#85877e"
        stroke="#555950"
        strokeWidth={2}
        lineJoin="round"
      />
      <Line
        points={[
          width * 0.14,
          height * 0.35,
          width * 0.86,
          height * 0.35,
        ]}
        stroke="#d9d6c9"
        strokeWidth={3}
      />
      <Circle
        x={width * 0.5}
        y={height * 0.27}
        radius={height * 0.055}
        fill="#d7bb79"
        stroke="#6a665b"
        strokeWidth={1}
      />
      <Line
        points={[
          width * 0.5,
          height * 0.27,
          width * 0.5,
          height * 0.235,
          width * 0.53,
          height * 0.27,
          width * 0.52,
          height * 0.29,
        ]}
        stroke="#62594a"
        strokeWidth={1.2}
        lineCap="round"
        lineJoin="round"
      />
      {[0.2, 0.4, 0.6, 0.8].map((fraction) => (
        <Group key={`museum-column-${fraction}`}>
          <Rect
            x={width * (fraction - 0.035)}
            y={height * 0.41}
            width={width * 0.07}
            height={height * 0.37}
            fill="#e0ded1"
            stroke="#77766b"
            strokeWidth={1}
          />
          <Rect
            x={width * (fraction - 0.055)}
            y={height * 0.4}
            width={width * 0.11}
            height={height * 0.045}
            fill="#d2cfc1"
            stroke="#77766b"
            strokeWidth={1}
          />
          <Rect
            x={width * (fraction - 0.055)}
            y={height * 0.77}
            width={width * 0.11}
            height={height * 0.045}
            fill="#d2cfc1"
            stroke="#77766b"
            strokeWidth={1}
          />
        </Group>
      ))}
      <Rect
        x={width * 0.43}
        y={height * 0.58}
        width={width * 0.14}
        height={height * 0.28}
        fill="#694d3d"
        stroke="#493a30"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.45}
        y={height * 0.61}
        width={width * 0.1}
        height={height * 0.11}
        fill="#e1c987"
        stroke="#f2e8c9"
        strokeWidth={1}
      />
      <Circle
        x={width * 0.54}
        y={height * 0.74}
        radius={1.3}
        fill="#e9c66b"
      />
      <Rect
        x={width * 0.22}
        y={height * 0.49}
        width={width * 0.1}
        height={height * 0.16}
        fill="#aecbc6"
        stroke="#756f60"
        strokeWidth={1}
      />
      <Rect
        x={width * 0.68}
        y={height * 0.49}
        width={width * 0.1}
        height={height * 0.16}
        fill="#aecbc6"
        stroke="#756f60"
        strokeWidth={1}
      />
      <Line
        points={[
          width * 0.13,
          height * 0.87,
          width * 0.87,
          height * 0.87,
        ]}
        stroke="#e4dfd0"
        strokeWidth={3}
      />
      <Line
        points={[
          width * 0.17,
          height * 0.91,
          width * 0.83,
          height * 0.91,
        ]}
        stroke="#85877e"
        strokeWidth={2}
      />
    </Group>
  );
}

function HotelVisual({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Group x={-width / 2} y={-height / 2} listening={false}>
      <Ellipse
        x={width * 0.5}
        y={height * 0.93}
        radiusX={width * 0.45}
        radiusY={height * 0.06}
        fill="#52625c"
        opacity={0.24}
      />
      <Rect
        x={width * 0.1}
        y={height * 0.25}
        width={width * 0.8}
        height={height * 0.64}
        fill="#e8d6b7"
        stroke="#6c5544"
        strokeWidth={2}
        cornerRadius={2}
      />
      <Line
        points={[
          width * 0.05,
          height * 0.28,
          width * 0.19,
          height * 0.08,
          width * 0.82,
          height * 0.08,
          width * 0.95,
          height * 0.28,
          width * 0.89,
          height * 0.33,
          width * 0.11,
          height * 0.33,
        ]}
        closed
        fill="#56727a"
        stroke="#3f565d"
        strokeWidth={2}
        lineJoin="round"
      />
      <Line
        points={[
          width * 0.14,
          height * 0.3,
          width * 0.86,
          height * 0.3,
        ]}
        stroke="#b6c4ac"
        strokeWidth={2}
      />
      <Rect
        x={width * 0.23}
        y={height * 0.17}
        width={width * 0.54}
        height={height * 0.1}
        fill="#f1dfbf"
        stroke="#586a67"
        strokeWidth={1.3}
        cornerRadius={2}
      />
      <Text
        x={width * 0.25}
        y={height * 0.18}
        width={width * 0.5}
        height={height * 0.07}
        text="SEASIDE INN"
        fontSize={height * 0.065}
        fontStyle="bold"
        fill="#526968"
        align="center"
        verticalAlign="middle"
      />
      <Rect
        x={width * 0.15}
        y={height * 0.38}
        width={width * 0.7}
        height={height * 0.19}
        fill="#d1e4dc"
        stroke="#66786e"
        strokeWidth={1.5}
      />
      {[0.31, 0.5, 0.69].map((fraction) => (
        <Line
          key={`hotel-upper-window-${fraction}`}
          points={[
            width * fraction,
            height * 0.39,
            width * fraction,
            height * 0.56,
          ]}
          stroke="#f4ead5"
          strokeWidth={2}
        />
      ))}
      <Rect
        x={width * 0.12}
        y={height * 0.58}
        width={width * 0.76}
        height={height * 0.045}
        fill="#916c4f"
        stroke="#604a38"
        strokeWidth={1}
      />
      {[0.2, 0.4, 0.6, 0.8].map((fraction, index) => (
        <Group key={`hotel-balcony-flower-${fraction}`}>
          <Rect
            x={width * (fraction - 0.055)}
            y={height * 0.53}
            width={width * 0.11}
            height={height * 0.06}
            fill="#a16b4b"
            stroke="#654a37"
            strokeWidth={1}
          />
          <Circle
            x={width * fraction}
            y={height * 0.51}
            radius={height * 0.035}
            fill={["#d98497", "#e7c55a", "#8da981", "#d98497"][index]}
          />
          <Line
            points={[
              width * fraction,
              height * 0.5,
              width * fraction,
              height * 0.55,
            ]}
            stroke="#5d8056"
            strokeWidth={1.2}
          />
        </Group>
      ))}
      <Rect
        x={width * 0.16}
        y={height * 0.68}
        width={width * 0.2}
        height={height * 0.16}
        fill="#b8d7d1"
        stroke="#6c6654"
        strokeWidth={1.5}
      />
      <Line
        points={[
          width * 0.26,
          height * 0.69,
          width * 0.26,
          height * 0.83,
        ]}
        stroke="#f6eddc"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.64}
        y={height * 0.68}
        width={width * 0.2}
        height={height * 0.16}
        fill="#b8d7d1"
        stroke="#6c6654"
        strokeWidth={1.5}
      />
      <Line
        points={[
          width * 0.74,
          height * 0.69,
          width * 0.74,
          height * 0.83,
        ]}
        stroke="#f6eddc"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.43}
        y={height * 0.67}
        width={width * 0.14}
        height={height * 0.22}
        fill="#75513d"
        stroke="#4f3d32"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.45}
        y={height * 0.69}
        width={width * 0.1}
        height={height * 0.08}
        fill="#c5e1d9"
        stroke="#e7d8bd"
        strokeWidth={1}
      />
      <Circle
        x={width * 0.54}
        y={height * 0.82}
        radius={1.2}
        fill="#edc66a"
      />
      <Rect
        x={width * 0.11}
        y={height * 0.64}
        width={width * 0.78}
        height={height * 0.035}
        fill="#987250"
        stroke="#624b38"
        strokeWidth={1}
      />
      {[0.13, 0.87].map((fraction) => (
        <Rect
          key={`hotel-porch-post-${fraction}`}
          x={width * (fraction - 0.018)}
          y={height * 0.64}
          width={width * 0.036}
          height={height * 0.24}
          fill="#f3e4c8"
          stroke="#79604a"
          strokeWidth={1}
        />
      ))}
      <Line
        points={[
          width * 0.14,
          height * 0.83,
          width * 0.43,
          height * 0.83,
        ]}
        stroke="#987250"
        strokeWidth={1.5}
      />
      <Line
        points={[
          width * 0.57,
          height * 0.83,
          width * 0.86,
          height * 0.83,
        ]}
        stroke="#987250"
        strokeWidth={1.5}
      />
      <Line
        points={[
          width * 0.1,
          height * 0.89,
          width * 0.9,
          height * 0.89,
        ]}
        stroke="#f4e5c7"
        strokeWidth={2}
      />
    </Group>
  );
}

const airportColorStyles: Record<
  AirportColor,
  { facade: string; facadeShade: string; trim: string }
> = {
  yellow: { facade: "#e8c85b", facadeShade: "#b18d39", trim: "#fff0b8" },
  blue: { facade: "#72b5d0", facadeShade: "#477f9c", trim: "#d8eff0" },
  green: { facade: "#87b66c", facadeShade: "#557e49", trim: "#e2efc9" },
  orange: { facade: "#e69555", facadeShade: "#a85e3b", trim: "#ffe0ae" },
};

function AirportVisual({
  width,
  height,
  color,
}: {
  width: number;
  height: number;
  color: AirportColor;
}) {
  const colors = airportColorStyles[color];
  const terminalX = width * 0.06;
  const terminalWidth = width * 0.54;
  const terminalY = height * 0.35;
  const terminalHeight = height * 0.53;
  const towerX = width * 0.39;
  const towerWidth = width * 0.18;
  const dockX = width * 0.53;
  const dockY = height * 0.69;
  const dockWidth = width * 0.44;
  const dockHeight = height * 0.16;

  return (
    <Group x={-width / 2} y={-height / 2} listening={false}>
      <Ellipse
        x={width * 0.34}
        y={height * 0.91}
        radiusX={width * 0.29}
        radiusY={height * 0.045}
        fill="#52665a"
        opacity={0.25}
      />
      <Line
        points={[
          terminalX - 2,
          terminalY + 2,
          terminalX + terminalWidth * 0.52,
          height * 0.2,
          terminalX + terminalWidth + 3,
          terminalY + 2,
          terminalX + terminalWidth,
          terminalY + height * 0.1,
          terminalX + 2,
          terminalY + height * 0.1,
        ]}
        closed
        fill="#58635e"
        stroke="#384640"
        strokeWidth={2}
        lineJoin="round"
      />
      <Rect
        x={terminalX}
        y={terminalY}
        width={terminalWidth}
        height={terminalHeight}
        fill={colors.facade}
        stroke={colors.facadeShade}
        strokeWidth={2}
        cornerRadius={2}
      />
      <Rect
        x={towerX}
        y={height * 0.12}
        width={towerWidth}
        height={height * 0.31}
        fill={colors.facadeShade}
        stroke="#384640"
        strokeWidth={1.5}
      />
      <Rect
        x={towerX - width * 0.025}
        y={height * 0.075}
        width={towerWidth + width * 0.05}
        height={height * 0.07}
        fill="#58635e"
        stroke="#384640"
        strokeWidth={1.5}
      />
      <Rect
        x={towerX + width * 0.025}
        y={height * 0.17}
        width={towerWidth - width * 0.05}
        height={height * 0.13}
        fill="#c6e4df"
        stroke="#425b59"
        strokeWidth={1.2}
      />
      <Line
        points={[
          towerX + towerWidth / 2,
          height * 0.17,
          towerX + towerWidth / 2,
          height * 0.3,
        ]}
        stroke={colors.trim}
        strokeWidth={1.5}
      />
      <Line
        points={[
          towerX + width * 0.025,
          height * 0.235,
          towerX + towerWidth - width * 0.025,
          height * 0.235,
        ]}
        stroke={colors.trim}
        strokeWidth={1.5}
      />
      {[0.13, 0.29].map((fraction) => (
        <Group key={`airport-window-${fraction}`}>
          <Rect
            x={width * fraction}
            y={height * 0.47}
            width={width * 0.105}
            height={height * 0.2}
            fill="#c6e4df"
            stroke={colors.trim}
            strokeWidth={2}
          />
          <Line
            points={[
              width * fraction + width * 0.0525,
              height * 0.47,
              width * fraction + width * 0.0525,
              height * 0.67,
            ]}
            stroke="#edf4e5"
            strokeWidth={1.5}
          />
        </Group>
      ))}
      <Rect
        x={width * 0.47}
        y={height * 0.59}
        width={width * 0.09}
        height={height * 0.29}
        fill="#75513a"
        stroke="#49382d"
        strokeWidth={1.5}
      />
      <Rect
        x={width * 0.485}
        y={height * 0.62}
        width={width * 0.06}
        height={height * 0.09}
        fill="#c6e4df"
        stroke="#49382d"
        strokeWidth={1}
      />
      <Circle
        x={width * 0.54}
        y={height * 0.78}
        radius={1.4}
        fill="#f3d16b"
      />
      <Rect
        x={width * 0.13}
        y={height * 0.72}
        width={width * 0.22}
        height={height * 0.1}
        fill={colors.facadeShade}
        stroke="#684b36"
        strokeWidth={1}
        cornerRadius={2}
      />
      <Text
        x={width * 0.13}
        y={height * 0.73}
        width={width * 0.22}
        height={height * 0.08}
        text="ISLAND AIR"
        fontSize={height * 0.065}
        fontStyle="bold"
        fill="#fff5db"
        align="center"
        verticalAlign="middle"
      />
      <Rect
        x={dockX}
        y={dockY}
        width={dockWidth}
        height={dockHeight}
        fill="#ad7c4c"
        stroke="#64482f"
        strokeWidth={1.5}
        cornerRadius={2}
      />
      {Array.from({ length: 5 }, (_, index) => {
        const x = dockX + (dockWidth * (index + 1)) / 6;
        return (
          <Line
            key={`airport-dock-plank-${index}`}
            points={[x, dockY + 1, x, dockY + dockHeight - 1]}
            stroke="#805b39"
            strokeWidth={1}
          />
        );
      })}
      {[dockX + dockWidth * 0.72, dockX + dockWidth * 0.94].map((x) => (
        <Rect
          key={`airport-dock-post-${x}`}
          x={x}
          y={dockY - 2}
          width={2.5}
          height={dockHeight + 5}
          fill="#704c31"
          stroke="#513b2b"
          strokeWidth={0.7}
        />
      ))}
      <Line
        points={[
          dockX + dockWidth * 0.72,
          height * 0.9,
          dockX + dockWidth * 0.82,
          height * 0.875,
          dockX + dockWidth * 0.93,
          height * 0.9,
        ]}
        stroke="#72bbcd"
        strokeWidth={1.5}
        lineCap="round"
        tension={0.4}
      />
      <Line
        points={[
          width * 0.76,
          height * 0.48,
          width * 0.81,
          height * 0.45,
          width * 0.83,
          height * 0.38,
          width * 0.85,
          height * 0.38,
          width * 0.845,
          height * 0.46,
          width * 0.94,
          height * 0.48,
          width * 0.94,
          height * 0.51,
          width * 0.845,
          height * 0.51,
          width * 0.83,
          height * 0.58,
          width * 0.81,
          height * 0.58,
          width * 0.81,
          height * 0.51,
          width * 0.76,
          height * 0.51,
        ]}
        closed
        fill="#f3f5e9"
        stroke="#61716c"
        strokeWidth={1}
        lineJoin="round"
      />
      <Line
        points={[
          width * 0.81,
          height * 0.54,
          width * 0.845,
          height * 0.55,
          width * 0.89,
          height * 0.54,
        ]}
        stroke="#805b39"
        strokeWidth={1.2}
        lineCap="round"
      />
    </Group>
  );
}

function ProduceVisual({
  produceId,
  size,
}: {
  produceId: ProduceId;
  size: number;
}) {
  const pumpkinColor = pumpkinColors[produceId];
  const icon = pumpkinColor ? (
    <Group>
      <Circle
        x={0}
        y={2}
        radius={13}
        fill={pumpkinColor}
        stroke="#805733"
        strokeWidth={1.5}
      />
      <Line
        points={[-4, -10, -3, 12]}
        stroke="#9d713e"
        strokeWidth={1.2}
      />
      <Line
        points={[4, -10, 3, 12]}
        stroke="#9d713e"
        strokeWidth={1.2}
      />
      <Line
        points={[0, -11, 0, -16]}
        stroke="#547c45"
        strokeWidth={3}
        lineCap="round"
      />
    </Group>
  ) : produceId === "carrot" ? (
    <Group>
      <Line
        points={[-7, -9, 7, -9, 4, 3, 0, 17, -4, 3]}
        closed
        fill="#e98a3b"
        stroke="#9b5b32"
        strokeWidth={1.5}
        lineJoin="round"
      />
      {[-3, 2, 7].map((y) => (
        <Line
          key={`carrot-groove-${y}`}
          points={[-3, y, 2, y + 1]}
          stroke="#f6bd67"
          strokeWidth={1}
        />
      ))}
      <Line
        points={[0, -8, -8, -16, -5, -7, -2, -15, 1, -8, 8, -15, 4, -6]}
        stroke="#5f9653"
        strokeWidth={3}
        lineCap="round"
        lineJoin="round"
      />
    </Group>
  ) : produceId === "potato" ? (
    <Group>
      <Ellipse
        x={0}
        y={1}
        radiusX={13}
        radiusY={10}
        fill="#c49a62"
        stroke="#85603e"
        strokeWidth={1.5}
      />
      {[
        [-6, -2],
        [5, -4],
        [2, 5],
        [-8, 4],
      ].map(([x, y]) => (
        <Circle
          key={`potato-eye-${x}-${y}`}
          x={x}
          y={y}
          radius={1.1}
          fill="#805b3b"
        />
      ))}
    </Group>
  ) : produceId === "tomato" ? (
    <Group>
      <Ellipse
        x={0}
        y={2}
        radiusX={12}
        radiusY={11}
        fill="#d84f43"
        stroke="#963c37"
        strokeWidth={1.5}
      />
      <Line
        points={[-2, -8, -8, -13, -4, -12, 0, -16, 2, -11, 8, -13, 4, -8]}
        closed
        fill="#5c8b4e"
        stroke="#436b3d"
        strokeWidth={1}
        lineJoin="round"
      />
      <Line
        points={[0, -9, 0, -13]}
        stroke="#527c43"
        strokeWidth={2}
      />
    </Group>
  ) : produceId === "wheat" ? (
    <Group>
      {[-8, 0, 8].map((x, index) => (
        <Group key={`wheat-stalk-${x}`}>
          <Line
            points={[x, 17, x + (index - 1) * 3, -13]}
            stroke="#718a43"
            strokeWidth={2}
            lineCap="round"
          />
          {[-11, -6, -1].map((y, grainIndex) => (
            <Ellipse
              key={`wheat-grain-${grainIndex}`}
              x={x + (index - 1) * 3 + (grainIndex % 2 === 0 ? -3 : 3)}
              y={y}
              radiusX={2.2}
              radiusY={3.5}
              fill="#e7bd53"
              stroke="#b48b38"
              strokeWidth={0.8}
            />
          ))}
        </Group>
      ))}
    </Group>
  ) : produceId === "sugarcane" ? (
    <Group scaleX={0.72} scaleY={0.625}>
      <Ellipse
        x={0}
        y={17}
        radiusX={17}
        radiusY={4}
        fill="#728254"
        opacity={0.65}
      />
      {[
        { x: -10, top: -8, color: "#8fc36a", shade: "#5c914d" },
        { x: 0, top: -18, color: "#a5ce71", shade: "#668f4c" },
        { x: 10, top: -11, color: "#79b260", shade: "#4f8248" },
      ].map(({ x, top, color, shade }) => (
        <Group key={`sugarcane-stalk-${x}`}>
          <Line
            points={[
              x,
              top + 5,
              x - 12,
              top - 6,
              x - 3,
              top + 1,
              x - 1,
              top - 13,
              x + 3,
              top + 1,
              x + 12,
              top - 7,
              x + 5,
              top + 7,
            ]}
            closed
            fill="#659d50"
            stroke="#4f7947"
            strokeWidth={1}
            lineJoin="round"
          />
          <Line
            points={[x - 4, 17, x - 4, top, x + 3, top, x + 4, 17]}
            closed
            fill={color}
            stroke={shade}
            strokeWidth={1.5}
            lineJoin="round"
          />
          {[-5, 5, 14].map((y) => (
            <Line
              key={`sugarcane-joint-${y}`}
              points={[x - 3.5, y, x + 3.5, y]}
              stroke="#d7df91"
              strokeWidth={1.5}
            />
          ))}
          <Line
            points={[x - 1, top + 2, x - 1, 15]}
            stroke="#d7e58d"
            strokeWidth={1}
            opacity={0.85}
          />
        </Group>
      ))}
    </Group>
  ) : produceId === "bamboo-shoot" ? (
    <Group>
      <Line
        points={[-11, 15, -8, -6, 0, -17, 8, -6, 11, 15]}
        closed
        fill="#92b95d"
        stroke="#567b45"
        strokeWidth={1.5}
        lineJoin="round"
      />
      <Line
        points={[-8, 4, 8, 4, -7, 9, 7, 9]}
        stroke="#d6d98b"
        strokeWidth={1.5}
      />
      <Line
        points={[-2, -11, -12, -17, -4, -10, 0, -20, 2, -11, 12, -17, 5, -8]}
        stroke="#5f9653"
        strokeWidth={2.5}
        lineCap="round"
        lineJoin="round"
      />
    </Group>
  ) : produceId.startsWith("mushroom-") ? (
    <Group>
      <Rect
        x={-4}
        y={-1}
        width={8}
        height={17}
        fill="#f1dfbd"
        stroke="#89745a"
        strokeWidth={1}
        cornerRadius={3}
      />
      <Ellipse
        x={0}
        y={-3}
        radiusX={produceId === "mushroom-skinny" ? 6 : 13}
        radiusY={
          produceId === "mushroom-flat"
            ? 5
            : produceId === "mushroom-skinny"
              ? 4
              : 8
        }
        fill={
          produceId === "mushroom-elegant"
            ? "#bf6c5a"
            : produceId === "mushroom-rare"
              ? "#a99ac0"
              : produceId === "mushroom-skinny"
                ? "#9b754f"
                : "#a77a4f"
        }
        stroke="#73563c"
        strokeWidth={1.5}
      />
      {(produceId === "mushroom-elegant" ||
        produceId === "mushroom-rare") && (
        <>
          <Circle x={-5} y={-5} radius={1.7} fill="#f4e3c2" />
          <Circle x={4} y={-1} radius={1.5} fill="#f4e3c2" />
        </>
      )}
      {produceId === "mushroom-round" && (
        <Ellipse
          x={0}
          y={1}
          radiusX={11}
          radiusY={5}
          fill="#d8c29a"
          opacity={0.8}
        />
      )}
    </Group>
  ) : produceId === "turnip" ? (
    <Group>
      <Ellipse
        x={0}
        y={4}
        radiusX={10}
        radiusY={12}
        fill="#f0e2c6"
        stroke="#a79577"
        strokeWidth={1.5}
      />
      <Ellipse
        x={0}
        y={-4}
        radiusX={10}
        radiusY={6}
        fill="#a96d9a"
        stroke="#765174"
        strokeWidth={1.3}
      />
      <Line
        points={[-1, -8, -8, -17, -4, -9, 0, -18, 3, -9, 10, -16, 5, -7]}
        stroke="#5f9653"
        strokeWidth={2.5}
        lineCap="round"
        lineJoin="round"
      />
    </Group>
  ) : (
    <Text
      x={-18}
      y={-18}
      width={36}
      height={36}
      text={produceEmojis[produceId]}
      fontSize={30}
      align="center"
      verticalAlign="middle"
    />
  );

  return (
    <Group
      x={-21}
      y={-21}
      scaleX={size / 42}
      scaleY={size / 42}
      listening={false}
    >
      {icon}
    </Group>
  );
}

function PineTreeVisual({ size }: { size: number }) {
  return (
    <Group
      x={-21}
      y={-21}
      scaleX={size / 42}
      scaleY={size / 42}
      listening={false}
    >
      <Ellipse
        x={21}
        y={38}
        radiusX={13}
        radiusY={3}
        fill="#52634a"
        opacity={0.28}
      />
      <Rect
        x={18}
        y={29}
        width={6}
        height={10}
        fill="#80593d"
        stroke="#60452f"
        strokeWidth={1}
      />
      <Line
        points={[4, 35, 21, 12, 38, 35]}
        closed
        fill="#3f7650"
        stroke="#315f44"
        strokeWidth={1.5}
        lineJoin="round"
      />
      <Line
        points={[8, 27, 21, 5, 34, 27]}
        closed
        fill="#568b5b"
        stroke="#3b714c"
        strokeWidth={1.5}
        lineJoin="round"
      />
      <Line
        points={[12, 18, 21, 0, 30, 18]}
        closed
        fill="#74a96b"
        stroke="#4d8056"
        strokeWidth={1.5}
        lineJoin="round"
      />
      <Line
        points={[10, 28, 17, 26, 21, 20, 25, 26, 32, 28]}
        stroke="#8ab874"
        strokeWidth={1.5}
        lineCap="round"
        lineJoin="round"
      />
      <Line
        points={[13, 19, 18, 17, 21, 12, 24, 17, 29, 19]}
        stroke="#a1c57b"
        strokeWidth={1.5}
        lineCap="round"
        lineJoin="round"
      />
    </Group>
  );
}

const objectFootprints: Record<IslandObjectType, { width: number; height: number }> = {
  tree: { width: 3, height: 3 },
  flower: { width: 2, height: 2 },
  "villager-home": { width: 4, height: 4 },
  "player-home": { width: 5, height: 4 },
  campsite: { width: 4, height: 4 },
  dock: { width: 8, height: 4 },
  produce: { width: 3, height: 3 },
  bridge: { width: 5, height: 3 },
  incline: { width: 3, height: 5 },
  "nooks-cranny": { width: 7, height: 4 },
  "resident-services": { width: 12, height: 10 },
  museum: { width: 7, height: 4 },
  "able-sisters": { width: 5, height: 4 },
  hotel: { width: 7, height: 4 },
  airport: { width: 9, height: 4 },
  rock: { width: 7, height: 6 },
};
const smallRockFootprint = { width: 3, height: 3 };
const riverPlacementTolerance = 18;
const cliffPlacementTolerance = 24;

const pathStyles: Record<PathMaterialType, { edge: string; surface: string }> = {
  dirt: { edge: "#d3bd8f", surface: "#a9875c" },
  brick: { edge: "#ddc2a8", surface: "#a86454" },
  stone: { edge: "#cbd0c5", surface: "#858d89" },
};

const produceEmojis: Record<ProduceId, string> = {
  apple: "🍎",
  cherry: "🍒",
  orange: "🍊",
  peach: "🍑",
  pear: "🍐",
  coconut: "🥥",
  carrot: "🥕",
  potato: "🥔",
  tomato: "🍅",
  wheat: "🌾",
  sugarcane: "🎋",
  "pumpkin-orange": "🎃",
  "pumpkin-yellow": "🎃",
  "pumpkin-green": "🎃",
  "pumpkin-white": "🎃",
  "bamboo-shoot": "🎍",
  "mushroom-round": "🍄",
  "mushroom-flat": "🍄",
  "mushroom-skinny": "🍄",
  "mushroom-elegant": "🍄",
  "mushroom-rare": "🍄",
  turnip: "🥬",
};

const pumpkinColors: Partial<Record<ProduceId, string>> = {
  "pumpkin-orange": "#e99039",
  "pumpkin-yellow": "#f0cf43",
  "pumpkin-green": "#79a957",
  "pumpkin-white": "#f1ead4",
};

function getBoundaryPoints(radius: number) {
  const points: TerrainPoint[] = [];

  for (let index = 0; index < islandBoundarySteps; index += 1) {
    const angle = (index / islandBoundarySteps) * Math.PI * 2;
    const directionScale = Math.max(
      Math.abs(Math.cos(angle)),
      Math.abs(Math.sin(angle)),
    );
    const boundaryVariation =
      1 +
      0.035 * Math.sin(angle * 2 + 0.7) +
      0.018 * Math.sin(angle * 3 - 1.1) +
      0.008 * Math.cos(angle * 5 + 0.4);
    const boundaryRadius = (radius / directionScale) * boundaryVariation;
    points.push({
      x: islandCenterX + Math.cos(angle) * boundaryRadius,
      y: islandCenterY + Math.sin(angle) * boundaryRadius,
    });
  }

  return points;
}

const defaultCoastline = getBoundaryPoints(coastRadius);

function flattenBoundary(points: TerrainPoint[]) {
  return points.flatMap(({ x, y }) => [x, y]);
}

function getStrokeLength(points: TerrainPoint[]) {
  return points.reduce((total, point, index) => {
    if (index === 0) return total;
    const previous = points[index - 1];
    return total + Math.hypot(point.x - previous.x, point.y - previous.y);
  }, 0);
}

function BrushStroke({
  points,
  shape,
  width,
  color,
  tension,
  dash,
}: {
  points: TerrainPoint[];
  shape: BrushShape | undefined;
  width: number;
  color: string;
  tension: number;
  dash?: number[];
}) {
  if (shape === "square") {
    const polygons = getSquareBrushPolygons(points, width / 2);
    return (
      <Shape
        fill={color}
        listening={false}
        sceneFunc={(context, node) => {
          context.beginPath();
          polygons.forEach((polygon) => {
            context.moveTo(polygon[0].x, polygon[0].y);
            polygon.slice(1).forEach(({ x, y }) => context.lineTo(x, y));
            context.closePath();
          });
          context.fillStrokeShape(node);
        }}
      />
    );
  }
  if (points.length === 1 && shape === "circle") {
    return (
      <Circle
        x={points[0].x}
        y={points[0].y}
        radius={width / 2}
        fill={color}
        listening={false}
      />
    );
  }
  if (points.length < 2) return null;

  return (
    <Line
      points={points.flatMap(({ x, y }) => [x, y])}
      stroke={color}
      strokeWidth={width}
      dash={dash}
      lineCap="round"
      lineJoin="round"
      tension={tension}
      listening={false}
    />
  );
}

function MaskedFeature({
  erasures,
  children,
}: {
  erasures: EraserStroke[];
  children: ReactNode;
}) {
  const clipErasure = (
    context: KonvaContext,
    start: TerrainPoint,
    end: TerrainPoint,
    radius: number,
  ) => {
    context.beginPath();
    context.rect(0, 0, mapWidth, mapHeight);
    if (start.x === end.x && start.y === end.y) {
      context.moveTo(start.x + radius, start.y);
      context.arc(start.x, start.y, radius, 0, Math.PI * 2);
    } else {
      const angle = Math.atan2(end.y - start.y, end.x - start.x);
      const offsetX = -Math.sin(angle) * radius;
      const offsetY = Math.cos(angle) * radius;
      context.moveTo(start.x + offsetX, start.y + offsetY);
      context.lineTo(end.x + offsetX, end.y + offsetY);
      context.arc(end.x, end.y, radius, angle + Math.PI / 2, angle - Math.PI / 2, true);
      context.lineTo(start.x - offsetX, start.y - offsetY);
      context.arc(start.x, start.y, radius, angle - Math.PI / 2, angle + Math.PI / 2, true);
      context.closePath();
    }
    context.clip("evenodd");
  };

  return (
    <Group
      clipFunc={erasures.length === 0 ? undefined : (context) => {
        // Intersect the areas outside each capsule to erase their union.
        erasures.forEach(({ points, radius }) => {
          if (points.length === 1) {
            clipErasure(context, points[0], points[0], radius);
          } else {
            points.slice(1).forEach((point, index) =>
              clipErasure(context, points[index], point, radius),
            );
          }
        });
        context.beginPath();
        context.rect(0, 0, mapWidth, mapHeight);
      }}
    >
      {children}
    </Group>
  );
}

function getTerrainBrushWidth(type: TerrainType) {
  return isCliffTerrainType(type) ? 42 : 30;
}

function getInnerBoundary(points: TerrainPoint[]) {
  return points.map((point) => {
    const angle = Math.atan2(
      point.y - islandCenterY,
      point.x - islandCenterX,
    );
    const localLandRatio =
      landRatio +
      0.022 * Math.sin(angle * 2 + 0.9) +
      0.012 * Math.sin(angle * 3 - 0.5);

    return {
      x: islandCenterX + (point.x - islandCenterX) * localLandRatio,
      y: islandCenterY + (point.y - islandCenterY) * localLandRatio,
    };
  });
}

function getCoastPosition(angle: number, points: TerrainPoint[]) {
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  let distance = Number.POSITIVE_INFINITY;

  for (let index = 0; index < points.length; index += 1) {
    const start = points[index];
    const end = points[(index + 1) % points.length];
    const segmentX = end.x - start.x;
    const segmentY = end.y - start.y;
    const offsetX = start.x - islandCenterX;
    const offsetY = start.y - islandCenterY;
    const denominator = directionX * segmentY - directionY * segmentX;
    if (Math.abs(denominator) < 0.0001) continue;

    const intersectionDistance =
      (offsetX * segmentY - offsetY * segmentX) / denominator;
    const segmentRatio =
      (offsetX * directionY - offsetY * directionX) / denominator;
    if (
      intersectionDistance >= 0 &&
      segmentRatio >= 0 &&
      segmentRatio <= 1 &&
      intersectionDistance < distance
    ) {
      distance = intersectionDistance;
    }
  }

  return Number.isFinite(distance)
    ? {
        x: islandCenterX + directionX * distance,
        y: islandCenterY + directionY * distance,
      }
    : points[0];
}

function getInlandCoastPosition(
  angle: number,
  coastline: TerrainPoint[],
  distance: number,
) {
  const coast = getCoastPosition(angle, coastline);
  const inwardX = islandCenterX - coast.x;
  const inwardY = islandCenterY - coast.y;
  const inwardLength = Math.hypot(inwardX, inwardY);

  return {
    x: coast.x + (inwardX / inwardLength) * distance,
    y: coast.y + (inwardY / inwardLength) * distance,
  };
}

function getRiverChannelGeometry(
  angle: number,
  coastline: TerrainPoint[],
  rotation = 0,
) {
  const coast = getCoastPosition(angle, coastline);
  const inwardX = islandCenterX - coast.x;
  const inwardY = islandCenterY - coast.y;
  const inwardLength = Math.hypot(inwardX, inwardY);
  const baseDirectionX = inwardX / inwardLength;
  const baseDirectionY = inwardY / inwardLength;
  const activeRotation = constrainShoreRotation(rotation);
  const rotationCos = Math.cos(activeRotation);
  const rotationSin = Math.sin(activeRotation);
  const directionX =
    baseDirectionX * rotationCos - baseDirectionY * rotationSin;
  const directionY =
    baseDirectionX * rotationSin + baseDirectionY * rotationCos;
  const tangentX = -directionY;
  const tangentY = directionX;
  const bend = Math.sin(angle * 2.7) * 14;
  const middleX = coast.x + directionX * 26 + tangentX * bend;
  const middleY = coast.y + directionY * 26 + tangentY * bend;
  const inlandX = coast.x + directionX * 62 + tangentX * bend * 0.4;
  const inlandY = coast.y + directionY * 62 + tangentY * bend * 0.4;

  return {
    coast,
    centerline: [
      { x: inlandX, y: inlandY },
      { x: middleX, y: middleY },
      coast,
    ],
    points: [inlandX, inlandY, middleX, middleY, coast.x, coast.y],
    rotationHandlePosition: { x: inlandX, y: inlandY },
  };
}

function getNearestPointOnPaths(
  position: TerrainPoint,
  paths: { points: TerrainPoint[]; erasures?: EraserStroke[] }[],
) {
  let nearest: {
    point: TerrainPoint;
    distance: number;
    angle: number;
  } | null = null;

  for (const path of paths) {
    for (let index = 1; index < path.points.length; index += 1) {
      const start = path.points[index - 1];
      const end = path.points[index];
      const deltaX = end.x - start.x;
      const deltaY = end.y - start.y;
      const segmentLengthSquared = deltaX * deltaX + deltaY * deltaY;
      if (segmentLengthSquared === 0) continue;

      const progress = clamp(
        ((position.x - start.x) * deltaX +
          (position.y - start.y) * deltaY) /
          segmentLengthSquared,
        0,
        1,
      );
      const point = {
        x: start.x + deltaX * progress,
        y: start.y + deltaY * progress,
      };
      if (path.erasures?.some((stroke) =>
        isPointNearStroke(point, stroke.points, stroke.radius),
      )) {
        continue;
      }
      const distance = Math.hypot(position.x - point.x, position.y - point.y);
      if (nearest === null || distance < nearest.distance) {
        nearest = {
          point,
          distance,
          angle: Math.atan2(deltaY, deltaX),
        };
      }
    }
  }

  return nearest;
}

function isPointInsidePolygon(x: number, y: number, points: number[]) {
  let inside = false;

  for (
    let current = 0, previous = points.length - 2;
    current < points.length;
    previous = current, current += 2
  ) {
    const currentX = points[current];
    const currentY = points[current + 1];
    const previousX = points[previous];
    const previousY = points[previous + 1];
    const crosses =
      currentY > y !== previousY > y &&
      x <
        ((previousX - currentX) * (y - currentY)) /
          (previousY - currentY) +
          currentX;

    if (crosses) inside = !inside;
  }

  return inside;
}

function isPointInsideIsland(x: number, y: number, coastline: number[]) {
  return isPointInsidePolygon(x, y, coastline);
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function constrainPeninsulaAngle(angle: number) {
  const fullTurn = Math.PI * 2;
  const normalizedAngle = ((angle % fullTurn) + fullTurn) % fullTurn;
  const northStart = northSideStartAngle + fullTurn;
  const northEnd = northSideEndAngle + fullTurn;

  if (normalizedAngle < northStart || normalizedAngle > northEnd) {
    return normalizedAngle;
  }

  return normalizedAngle - northStart < northEnd - normalizedAngle
    ? northStart - peninsulaNorthClearance
    : northEnd + peninsulaNorthClearance;
}

function constrainShoreRotation(rotation: number) {
  const fullTurn = Math.PI * 2;
  const normalizedRotation =
    ((rotation + Math.PI) % fullTurn + fullTurn) % fullTurn - Math.PI;
  return clamp(
    normalizedRotation,
    -shoreRotationLimit,
    shoreRotationLimit,
  );
}

function getStretchedCoastline(
  points: TerrainPoint[],
  angle: number,
  targetX: number,
  targetY: number,
) {
  const handle = getCoastPosition(angle, points);
  const scaleX =
    Math.abs(handle.x - islandCenterX) < 1
      ? 1
      : (targetX - islandCenterX) / (handle.x - islandCenterX);
  const scaleY =
    Math.abs(handle.y - islandCenterY) < 1
      ? 1
      : (targetY - islandCenterY) / (handle.y - islandCenterY);
  const maxExtentX = Math.max(
    ...points.map((point) => Math.abs(point.x - islandCenterX)),
  );
  const maxExtentY = Math.max(
    ...points.map((point) => Math.abs(point.y - islandCenterY)),
  );
  const maxScaleX =
    (Math.min(islandCenterX, mapWidth - islandCenterX) - 12) / maxExtentX;
  const maxScaleY =
    (Math.min(islandCenterY, mapHeight - islandCenterY) - 12) / maxExtentY;
  const boundedScaleX = clamp(scaleX, 0.35, maxScaleX);
  const boundedScaleY = clamp(scaleY, 0.35, maxScaleY);

  return points.map((point) => ({
    x: islandCenterX + (point.x - islandCenterX) * boundedScaleX,
    y: islandCenterY + (point.y - islandCenterY) * boundedScaleY,
  }));
}

function hasSelfIntersections(points: TerrainPoint[]) {
  const cross = (a: TerrainPoint, b: TerrainPoint, c: TerrainPoint) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  for (let first = 0; first < points.length; first += 1) {
    const firstEnd = (first + 1) % points.length;
    for (let second = first + 1; second < points.length; second += 1) {
      const secondEnd = (second + 1) % points.length;
      if (first === second || firstEnd === second || secondEnd === first) {
        continue;
      }

      const a = points[first];
      const b = points[firstEnd];
      const c = points[second];
      const d = points[secondEnd];
      const firstSide = cross(a, b, c);
      const secondSide = cross(a, b, d);
      const thirdSide = cross(c, d, a);
      const fourthSide = cross(c, d, b);
      if (
        firstSide * secondSide < 0 &&
        thirdSide * fourthSide < 0
      ) {
        return true;
      }
    }
  }

  return false;
}

function getReshapedCoastline(
  points: TerrainPoint[],
  index: number,
  targetX: number,
  targetY: number,
) {
  const anchor = points[index];
  const deltaX = clamp(targetX, 12, mapWidth - 12) - anchor.x;
  const deltaY = clamp(targetY, 12, mapHeight - 12) - anchor.y;
  const makeCandidate = (progress: number) =>
    points.map((point, pointIndex) => {
      const directDistance = Math.abs(pointIndex - index);
      const distance = Math.min(directDistance, points.length - directDistance);
      if (distance > coastlineInfluenceRadius) return point;

      const influence =
        (1 + Math.cos((Math.PI * distance) / coastlineInfluenceRadius)) / 2;
      return {
        x: clamp(point.x + deltaX * progress * influence, 12, mapWidth - 12),
        y: clamp(point.y + deltaY * progress * influence, 12, mapHeight - 12),
      };
    });

  const fullCandidate = makeCandidate(1);
  if (!hasSelfIntersections(fullCandidate)) return fullCandidate;

  let acceptedProgress = 0;
  let rejectedProgress = 1;
  let acceptedCandidate = points;
  for (let iteration = 0; iteration < 9; iteration += 1) {
    const progress = (acceptedProgress + rejectedProgress) / 2;
    const candidate = makeCandidate(progress);
    if (hasSelfIntersections(candidate)) {
      rejectedProgress = progress;
    } else {
      acceptedProgress = progress;
      acceptedCandidate = candidate;
    }
  }
  return acceptedCandidate;
}

function getPondShapePoints(points: TerrainPoint[]) {
  if (points.length < 2) return [];

  if (points.length >= 3) {
    return points.flatMap(({ x, y }) => [x, y]);
  }

  const start = points[0];
  const end = points[points.length - 1];
  const radiusX = Math.abs(end.x - start.x) / 2;
  const radiusY = Math.abs(end.y - start.y) / 2;
  if (radiusX < 8 || radiusY < 8) return [];

  const centerX = (start.x + end.x) / 2;
  const centerY = (start.y + end.y) / 2;

  return Array.from({ length: 48 }, (_, index) => {
    const angle = (index / 48) * Math.PI * 2;
    return [
      centerX + Math.cos(angle) * radiusX,
      centerY + Math.sin(angle) * radiusY,
    ];
  }).flat();
}

function getDistanceToSegment(
  point: TerrainPoint,
  start: TerrainPoint,
  end: TerrainPoint,
) {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  const progress =
    lengthSquared === 0
      ? 0
      : clamp(
          ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) /
            lengthSquared,
          0,
          1,
        );
  return Math.hypot(
    point.x - (start.x + progress * deltaX),
    point.y - (start.y + progress * deltaY),
  );
}

function isPointNearStroke(
  point: TerrainPoint,
  points: TerrainPoint[],
  radius: number,
) {
  if (points.length === 0) return false;
  if (points.length === 1) {
    return Math.hypot(point.x - points[0].x, point.y - points[0].y) <= radius;
  }

  return points.some((start, index) => {
    if (index === points.length - 1) return false;
    return (
      getDistanceToSegment(point, start, points[index + 1]) <= radius
    );
  });
}

function isPointNearSquareStroke(
  point: TerrainPoint,
  points: TerrainPoint[],
  radius: number,
) {
  return getSquareBrushPolygons(points, radius).some((polygon) => {
    const flattened = polygon.flatMap(({ x, y }) => [x, y]);
    return (
      isPointInsidePolygon(point.x, point.y, flattened) ||
      isPointNearStroke(point, [...polygon, polygon[0]], eraserRadius)
    );
  });
}

function doesEraserHitTerrain(point: TerrainPoint, feature: TerrainFeature) {
  if (feature.brushShape === "square") {
    return isPointNearSquareStroke(
      point,
      feature.points,
      getTerrainBrushWidth(feature.type) / 2,
    );
  }
  if (feature.type === "pond" && feature.brushShape === undefined) {
    const pondPoints = getPondShapePoints(feature.points);
    if (pondPoints.length === 0) return false;
    if (isPointInsidePolygon(point.x, point.y, pondPoints)) return true;
    const polygon = Array.from({ length: pondPoints.length / 2 }, (_, index) => ({
      x: pondPoints[index * 2],
      y: pondPoints[index * 2 + 1],
    }));
    return isPointNearStroke(point, [...polygon, polygon[0]], eraserRadius);
  }

  const lineRadius = isCliffTerrainType(feature.type) ? 21 : 19;
  return isPointNearStroke(point, feature.points, eraserRadius + lineRadius);
}

function isCliffTerrainType(type: TerrainType) {
  return type === "cliff" || type === "cliff-low" || type === "cliff-high";
}

function getWaterfallMarkPoints(points: TerrainPoint[]) {
  if (points.length < 2) return [];

  const middleIndex = Math.floor((points.length - 1) / 2);
  const before = points[Math.max(0, middleIndex - 1)];
  const after = points[Math.min(points.length - 1, middleIndex + 1)];
  const center = points[middleIndex];
  const length = Math.hypot(after.x - before.x, after.y - before.y);
  if (length === 0) return [];

  const perpendicularX = -(after.y - before.y) / length;
  const perpendicularY = (after.x - before.x) / length;
  return [
    center.x - perpendicularX * 17,
    center.y - perpendicularY * 17,
    center.x + perpendicularX * 17,
    center.y + perpendicularY * 17,
  ];
}

const oceanWaves = [
  [24, 132, 42, 127, 60, 132],
  [120, 782, 140, 777, 160, 782],
  [918, 103, 936, 98, 954, 103],
  [870, 772, 889, 767, 908, 772],
  [290, 34, 309, 29, 328, 34],
  [694, 831, 713, 826, 732, 831],
];

function getFitScale(width: number, height: number) {
  return Math.min((width - 48) / mapWidth, (height - 48) / mapHeight, 1);
}

export default function IslandCanvas({
  islandName,
  selectedTool,
  selectedTerrainType,
  terrainBrushShape,
  selectedBuildingType,
  selectedAirportColor,
  selectedPathMaterial,
  pathBrushShape,
  eraserMode,
  selectedFlowerSpecies,
  selectedFlowerColor,
  selectedFruitTreeType,
  selectedProduceId,
  selectedRockSize,
  houseRemodelingUnlocked,
  villagerHouseDesign,
}: IslandCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedObjectNode = useRef<KonvaGroup | null>(null);
  const transformerRef = useRef<KonvaTransformer | null>(null);
  const activeTerrainFeature = useRef<TerrainFeature | null>(null);
  const activePathFeature = useRef<PathFeature | null>(null);
  const isErasing = useRef(false);
  const activeEraserStroke = useRef<{
    stroke: EraserStroke;
    pathIds: Set<string>;
    terrainIds: Set<string>;
  } | null>(null);
  const coastlineDragStart = useRef<TerrainPoint[] | null>(null);
  const initializedView = useRef(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [view, setView] = useState({ scale: 0.65, x: 0, y: 0 });
  const [draftTerrainFeature, setDraftTerrainFeature] =
    useState<TerrainFeature | null>(null);
  const [draftPathFeature, setDraftPathFeature] =
    useState<PathFeature | null>(null);
  const [eraserPosition, setEraserPosition] =
    useState<TerrainPoint | null>(null);
  const [draftEraserStroke, setDraftEraserStroke] = useState<{
    stroke: EraserStroke;
    pathIds: Set<string>;
    terrainIds: Set<string>;
  } | null>(null);
  const [brushPosition, setBrushPosition] = useState<TerrainPoint | null>(null);
  const [draftCoastline, setDraftCoastline] = useState<TerrainPoint[] | null>(
    null,
  );
  const [placementMessage, setPlacementMessage] = useState<{
    tool: "bridge" | "incline";
    text: string;
  } | null>(null);
  const {
    objects,
    terrainFeatures,
    pathFeatures,
    islandCoastline,
    selectedObjectId,
    addObject,
    addTerrainFeature,
    removeTerrainFeature,
    addPathFeature,
    removePathFeature,
    eraseFeatureSections,
    setIslandCoastline,
    selectObject,
    moveObject,
    resizeObject,
    riverMouths,
    moveRiverMouth,
    moveRiverMouthRotation,
    hiddenBeachAngle,
    moveHiddenBeach,
    peninsulaAngle,
    movePeninsula,
    peninsulaRotation,
    movePeninsulaRotation,
    riverLayout,
    setRiverLayout,
  } = useIslandStore();
  const renderedPathFeatures = [
    ...pathFeatures,
    ...(draftPathFeature ? [draftPathFeature] : []),
  ];
  const getFeatureErasures = (
    feature: PathFeature | TerrainFeature,
    kind: "path" | "terrain",
  ) => {
    const erasures = feature.erasures ?? [];
    const affected = kind === "path"
      ? draftEraserStroke?.pathIds
      : draftEraserStroke?.terrainIds;
    return draftEraserStroke && affected?.has(feature.id)
      ? [...erasures, draftEraserStroke.stroke]
      : erasures;
  };
  const activeCoastline =
    draftCoastline ?? islandCoastline ?? defaultCoastline;
  const innerCoastline = getInnerBoundary(activeCoastline);
  const coastlinePoints = flattenBoundary(activeCoastline);
  const landPoints = flattenBoundary(innerCoastline);
  const riverMouthLayouts = riverMouths.map((riverMouth) => ({
    riverMouth,
    ...getRiverChannelGeometry(
      riverMouth.angle,
      activeCoastline,
      riverMouth.rotation ?? 0,
    ),
  }));
  const riverCenterlines = [
    ...terrainFeatures
      .filter((feature) => feature.type === "river"),
    ...riverMouthLayouts.map(({ centerline }) => ({ points: centerline })),
  ];
  const cliffCenterlines = terrainFeatures
    .filter((feature) => isCliffTerrainType(feature.type));
  const peninsulaCoastCenter = getCoastPosition(
    peninsulaAngle,
    activeCoastline,
  );
  const peninsulaInnerCenter = getCoastPosition(
    peninsulaAngle,
    innerCoastline,
  );
  const peninsulaOutwardX = peninsulaCoastCenter.x - islandCenterX;
  const peninsulaOutwardY = peninsulaCoastCenter.y - islandCenterY;
  const peninsulaOutwardLength = Math.hypot(
    peninsulaOutwardX,
    peninsulaOutwardY,
  );
  const peninsulaOutwardDirection = {
    x: peninsulaOutwardX / peninsulaOutwardLength,
    y: peninsulaOutwardY / peninsulaOutwardLength,
  };
  const peninsulaOutwardAngle = Math.atan2(
    peninsulaOutwardDirection.y,
    peninsulaOutwardDirection.x,
  );
  const activePeninsulaRotation =
    constrainShoreRotation(peninsulaRotation);
  const peninsulaDirection = {
    x:
      peninsulaOutwardDirection.x * Math.cos(activePeninsulaRotation) -
      peninsulaOutwardDirection.y * Math.sin(activePeninsulaRotation),
    y:
      peninsulaOutwardDirection.x * Math.sin(activePeninsulaRotation) +
      peninsulaOutwardDirection.y * Math.cos(activePeninsulaRotation),
  };
  const peninsulaTangent = {
    x: -peninsulaDirection.y,
    y: peninsulaDirection.x,
  };
  const peninsulaCoastDepth = Math.hypot(
    peninsulaCoastCenter.x - peninsulaInnerCenter.x,
    peninsulaCoastCenter.y - peninsulaInnerCenter.y,
  );
  const peninsulaBaseCenter = {
    x:
      peninsulaInnerCenter.x -
      peninsulaOutwardDirection.x * peninsulaBaseOverlap,
    y:
      peninsulaInnerCenter.y -
      peninsulaOutwardDirection.y * peninsulaBaseOverlap,
  };
  const peninsulaLength =
    peninsulaBaseOverlap + peninsulaCoastDepth + peninsulaOceanLength;
  const peninsulaSideLength = peninsulaLength - 4;
  const peninsulaPointAt = (distance: number, lateralOffset: number) => ({
    x:
      peninsulaBaseCenter.x +
      peninsulaDirection.x * distance +
      peninsulaTangent.x * lateralOffset,
    y:
      peninsulaBaseCenter.y +
      peninsulaDirection.y * distance +
      peninsulaTangent.y * lateralOffset,
  });
  const peninsulaTipCenter = peninsulaPointAt(peninsulaLength + 2, 0);
  const peninsulaPolygon = [
    peninsulaPointAt(0, -peninsulaHalfWidth),
    peninsulaPointAt(peninsulaSideLength, -peninsulaHalfWidth),
    peninsulaPointAt(peninsulaLength - 2, -peninsulaHalfWidth * 0.62),
    peninsulaTipCenter,
    peninsulaPointAt(peninsulaLength - 2, peninsulaHalfWidth * 0.62),
    peninsulaPointAt(peninsulaSideLength, peninsulaHalfWidth),
    peninsulaPointAt(0, peninsulaHalfWidth),
  ];
  const peninsulaOutlinePoints = flattenBoundary([
    peninsulaPointAt(6, -peninsulaHalfWidth),
    peninsulaPointAt(peninsulaSideLength, -peninsulaHalfWidth),
    peninsulaPointAt(peninsulaLength - 2, -peninsulaHalfWidth * 0.62),
    peninsulaTipCenter,
    peninsulaPointAt(peninsulaLength - 2, peninsulaHalfWidth * 0.62),
    peninsulaPointAt(peninsulaSideLength, peninsulaHalfWidth),
    peninsulaPointAt(6, peninsulaHalfWidth),
  ]);
  const peninsulaRotationHandlePosition = peninsulaPointAt(
    peninsulaLength + 11,
    0,
  );
  const peninsulaPolygonPoints = flattenBoundary(peninsulaPolygon);
  const northRockArcPoints = Array.from(
    { length: northRockArcSteps + 1 },
    (_, index) => {
      const angle =
        northSideStartAngle +
        (index / northRockArcSteps) *
          (northSideEndAngle - northSideStartAngle);
      return {
        outer: getCoastPosition(angle, activeCoastline),
        inner: getCoastPosition(angle, innerCoastline),
      };
    },
  );
  const northRockPolygonPoints = [
    ...northRockArcPoints.map(({ outer }) => outer),
    ...[...northRockArcPoints].reverse().map(({ inner }) => inner),
  ].flatMap(({ x, y }) => [x, y]);
  const northRockCracks = Array.from({ length: 17 }, (_, index) => {
    const fraction = (index + 1) / 18;
    const angle =
      northSideStartAngle +
      fraction * (northSideEndAngle - northSideStartAngle);
    const outer = getCoastPosition(angle, activeCoastline);
    const inner = getCoastPosition(angle, innerCoastline);
    const midpoint = {
      x: (outer.x + inner.x) / 2 + (index % 2 === 0 ? 4 : -4),
      y: (outer.y + inner.y) / 2,
    };

    return [outer, midpoint, inner].flatMap(({ x, y }) => [x, y]);
  });
  const beachArcPoints = Array.from(
    { length: hiddenBeachArcSteps + 1 },
    (_, index) => {
      const angle =
        hiddenBeachAngle -
        hiddenBeachHalfWidth +
        (index / hiddenBeachArcSteps) * hiddenBeachHalfWidth * 2;
      return {
        outer: getCoastPosition(angle, activeCoastline),
        inner: getInlandCoastPosition(
          angle,
          activeCoastline,
          hiddenBeachDepth,
        ),
      };
    },
  );
  const beachPolygonPoints = [
    ...beachArcPoints.map(({ outer }) => outer),
    ...[...beachArcPoints].reverse().map(({ inner }) => inner),
  ].flatMap(({ x, y }) => [x, y]);
  const beachCenter = getCoastPosition(hiddenBeachAngle, activeCoastline);
  const beachHandlePosition = getCoastPosition(
    hiddenBeachAngle,
    innerCoastline,
  );
  const beachEntrance = getInlandCoastPosition(
    hiddenBeachAngle,
    activeCoastline,
    hiddenBeachDepth,
  );
  const beachIslandEdge = getCoastPosition(hiddenBeachAngle, innerCoastline);
  const beachCliffWalls = [
    hiddenBeachAngle - hiddenBeachHalfWidth,
    hiddenBeachAngle + hiddenBeachHalfWidth,
  ].map((angle) => [
    getCoastPosition(angle, activeCoastline),
    getCoastPosition(angle, innerCoastline),
  ]);
  const beachOutwardX = beachCenter.x - islandCenterX;
  const beachOutwardY = beachCenter.y - islandCenterY;
  const beachOutwardLength = Math.hypot(beachOutwardX, beachOutwardY);
  const boatPosition = {
    x: beachCenter.x + (beachOutwardX / beachOutwardLength) * 34,
    y: beachCenter.y + (beachOutwardY / beachOutwardLength) * 34,
  };
  const boatRotation = ((hiddenBeachAngle + Math.PI / 2) * 180) / Math.PI;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      setViewport({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (initializedView.current || viewport.width === 0 || viewport.height === 0) {
      return;
    }

    const scale = Math.max(
      minScale,
      getFitScale(viewport.width, viewport.height),
    );
    setView({
      scale,
      x: (viewport.width - mapWidth * scale) / 2,
      y: (viewport.height - mapHeight * scale) / 2,
    });
    initializedView.current = true;
  }, [viewport]);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;

    transformer.nodes(
      selectedTool === "select" && selectedObjectNode.current
        ? [selectedObjectNode.current]
        : [],
    );
    transformer.getLayer()?.batchDraw();
  }, [objects, selectedObjectId, selectedTool]);

  const fitMap = () => {
    if (viewport.width === 0 || viewport.height === 0) return;

    const scale = Math.max(
      minScale,
      Math.min(maxScale, getFitScale(viewport.width, viewport.height)),
    );
    setView({
      scale,
      x: (viewport.width - mapWidth * scale) / 2,
      y: (viewport.height - mapHeight * scale) / 2,
    });
  };

  const zoomAtCenter = (factor: number) => {
    const nextScale = Math.max(
      minScale,
      Math.min(maxScale, view.scale * factor),
    );
    if (nextScale === view.scale) return;

    const center = { x: viewport.width / 2, y: viewport.height / 2 };
    const mapPoint = {
      x: (center.x - view.x) / view.scale,
      y: (center.y - view.y) / view.scale,
    };
    setView({
      scale: nextScale,
      x: center.x - mapPoint.x * nextScale,
      y: center.y - mapPoint.y * nextScale,
    });
  };

  const handleWheel = (event: KonvaEventObject<WheelEvent>) => {
    event.evt.preventDefault();
    const stage = event.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!stage || !pointer) return;

    const nextScale = Math.max(
      minScale,
      Math.min(maxScale, view.scale * (event.evt.deltaY > 0 ? 0.9 : 1.1)),
    );
    const mapPoint = {
      x: (pointer.x - stage.x()) / view.scale,
      y: (pointer.y - stage.y()) / view.scale,
    };
    setView({
      scale: nextScale,
      x: pointer.x - mapPoint.x * nextScale,
      y: pointer.y - mapPoint.y * nextScale,
    });
  };

  const getMapPositionAtPointer = (stage: KonvaStage) => {
    const pointer = stage.getRelativePointerPosition();
    if (
      !pointer ||
      pointer.x < 0 ||
      pointer.y < 0 ||
      pointer.x >= mapWidth ||
      pointer.y >= mapHeight
    ) {
      return null;
    }

    return pointer;
  };

  const beginCoastlineDrag = () => {
    coastlineDragStart.current = activeCoastline.map((point) => ({ ...point }));
  };

  const updateStretchPreview = (
    angle: number,
    x: number,
    y: number,
  ) => {
    const startingCoastline = coastlineDragStart.current;
    if (!startingCoastline) return;
    setDraftCoastline(
      getStretchedCoastline(startingCoastline, angle, x, y),
    );
  };

  const updateReshapePreview = (index: number, x: number, y: number) => {
    const startingCoastline = coastlineDragStart.current;
    if (!startingCoastline) return;
    setDraftCoastline(
      getReshapedCoastline(startingCoastline, index, x, y),
    );
  };

  const finishCoastlineDrag = (coastline: TerrainPoint[]) => {
    setIslandCoastline(coastline);
    setDraftCoastline(null);
    coastlineDragStart.current = null;
  };

  const handleTerrainStart = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (selectedTool !== "terrain") return;
    const stage = event.target.getStage();
    const position = stage ? getMapPositionAtPointer(stage) : null;
    if (
      !position ||
      !isPointInsidePolygon(position.x, position.y, landPoints)
    ) {
      return;
    }

    const feature: TerrainFeature = {
      id: crypto.randomUUID(),
      type: selectedTerrainType,
      points: [position],
      ...(terrainBrushShape ? { brushShape: terrainBrushShape } : {}),
    };
    activeTerrainFeature.current = feature;
    setDraftTerrainFeature(feature);
  };

  const handleTerrainMove = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    const activeFeature = activeTerrainFeature.current;
    if (!activeFeature) return;
    const stage = event.target.getStage();
    const position = stage ? getMapPositionAtPointer(stage) : null;
    if (
      !position ||
      !isPointInsidePolygon(position.x, position.y, landPoints)
    ) {
      return;
    }

    const lastPoint = activeFeature.points[activeFeature.points.length - 1];
    const minimumPointSpacing = activeFeature.type === "pond" ? 3 : 5;
    if (
      Math.hypot(position.x - lastPoint.x, position.y - lastPoint.y) <
      minimumPointSpacing
    ) {
      return;
    }
    const nextFeature: TerrainFeature = {
      ...activeFeature,
      points: [...activeFeature.points, position],
    };

    activeTerrainFeature.current = nextFeature;
    setDraftTerrainFeature(nextFeature);
  };

  const handleTerrainEnd = () => {
    const feature = activeTerrainFeature.current;
    if (!feature) return;

    const length = getStrokeLength(feature.points);
    const isLargeEnough =
      feature.type === "pond" && feature.brushShape === undefined
        ? feature.points.length >= 4 && length >= 36
        : feature.points.length > 0;

    if (isLargeEnough) addTerrainFeature(feature);
    activeTerrainFeature.current = null;
    setDraftTerrainFeature(null);
  };

  const handlePathStart = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (selectedTool !== "path") return;
    const stage = event.target.getStage();
    const position = stage ? getMapPositionAtPointer(stage) : null;
    if (
      !position ||
      !isPointInsidePolygon(position.x, position.y, landPoints)
    ) {
      return;
    }

    const feature: PathFeature = {
      id: crypto.randomUUID(),
      material: selectedPathMaterial,
      points: [position],
      brushShape: pathBrushShape,
    };
    activePathFeature.current = feature;
    setDraftPathFeature(feature);
  };

  const handlePathMove = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    const activeFeature = activePathFeature.current;
    if (!activeFeature) return;
    const stage = event.target.getStage();
    const position = stage ? getMapPositionAtPointer(stage) : null;
    if (
      !position ||
      !isPointInsidePolygon(position.x, position.y, landPoints)
    ) {
      return;
    }

    const lastPoint = activeFeature.points[activeFeature.points.length - 1];
    if (Math.hypot(position.x - lastPoint.x, position.y - lastPoint.y) < 5) {
      return;
    }
    const nextFeature = {
      ...activeFeature,
      points: [...activeFeature.points, position],
    };
    activePathFeature.current = nextFeature;
    setDraftPathFeature(nextFeature);
  };

  const handlePathEnd = () => {
    const feature = activePathFeature.current;
    if (!feature) return;
    if (feature.points.length > 0) addPathFeature(feature);
    activePathFeature.current = null;
    setDraftPathFeature(null);
  };

  const handleDrawingStart = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (selectedTool === "path") {
      handlePathStart(event);
    } else {
      handleTerrainStart(event);
    }
  };

  const handleDrawingMove = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (activePathFeature.current) {
      handlePathMove(event);
    } else {
      handleTerrainMove(event);
    }
  };

  const handleDrawingEnd = () => {
    if (activePathFeature.current) {
      handlePathEnd();
    } else {
      handleTerrainEnd();
    }
  };

  const eraseFeaturesAt = (position: TerrainPoint) => {
    pathFeatures.forEach((feature) => {
      if (
        !feature.erasures?.some((stroke) =>
          isPointNearStroke(position, stroke.points, stroke.radius),
        ) &&
        (feature.brushShape === "square"
          ? isPointNearSquareStroke(position, feature.points, 12.5)
          : isPointNearStroke(position, feature.points, eraserRadius + 13))
      ) {
        removePathFeature(feature.id);
      }
    });
    terrainFeatures.forEach((feature) => {
      if (
        !feature.erasures?.some((stroke) =>
          isPointNearStroke(position, stroke.points, stroke.radius),
        ) &&
        doesEraserHitTerrain(position, feature)
      ) {
        removeTerrainFeature(feature.id);
      }
    });
  };

  const recordBrushHits = (
    position: TerrainPoint,
    draft: NonNullable<typeof activeEraserStroke.current>,
  ) => {
    pathFeatures.forEach((feature) => {
      if (
        feature.brushShape === "square"
          ? isPointNearSquareStroke(position, feature.points, 12.5)
          : isPointNearStroke(position, feature.points, eraserRadius + 13)
      ) {
        draft.pathIds.add(feature.id);
      }
    });
    terrainFeatures.forEach((feature) => {
      if (doesEraserHitTerrain(position, feature)) {
        draft.terrainIds.add(feature.id);
      }
    });
  };

  const updateEraserStroke = (position: TerrainPoint) => {
    const draft = activeEraserStroke.current;
    if (!draft) return;
    const previous = draft.stroke.points[draft.stroke.points.length - 1];
    const distance = Math.hypot(position.x - previous.x, position.y - previous.y);
    if (distance < 3) return;
    const steps = Math.ceil(distance / (eraserRadius / 2));
    for (let index = 1; index <= steps; index += 1) {
      const progress = index / steps;
      recordBrushHits({
        x: previous.x + (position.x - previous.x) * progress,
        y: previous.y + (position.y - previous.y) * progress,
      }, draft);
    }
    draft.stroke = {
      ...draft.stroke,
      points: [...draft.stroke.points, position],
    };
    setDraftEraserStroke({ ...draft });
  };

  const handleEraserStart = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (selectedTool !== "eraser") return;
    const stage = event.target.getStage();
    const position = stage ? getMapPositionAtPointer(stage) : null;
    if (!position) return;
    isErasing.current = true;
    setEraserPosition(position);
    if (eraserMode === "feature") {
      eraseFeaturesAt(position);
    } else {
      const draft = {
        stroke: { points: [position], radius: eraserRadius },
        pathIds: new Set<string>(),
        terrainIds: new Set<string>(),
      };
      recordBrushHits(position, draft);
      activeEraserStroke.current = draft;
      setDraftEraserStroke({ ...draft });
    }
  };

  const handleCanvasPointerStart = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (selectedTool === "eraser") {
      handleEraserStart(event);
    } else {
      handleDrawingStart(event);
    }
  };

  const handleCanvasPointerMove = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (selectedTool === "eraser" || isErasing.current) {
      const stage = event.target.getStage();
      const position = stage ? getMapPositionAtPointer(stage) : null;
      setEraserPosition(position);
      if (isErasing.current && position) {
        if (activeEraserStroke.current) {
          updateEraserStroke(position);
        } else {
          eraseFeaturesAt(position);
        }
      }
      return;
    }

    setEraserPosition(null);
    if (selectedTool === "terrain" || selectedTool === "path") {
      const stage = event.target.getStage();
      const position = stage ? getMapPositionAtPointer(stage) : null;
      setBrushPosition(
        position && isPointInsidePolygon(position.x, position.y, landPoints)
          ? position
          : null,
      );
    }
    handleDrawingMove(event);
  };

  const handleCanvasPointerEnd = () => {
    if (isErasing.current) {
      isErasing.current = false;
      const draft = activeEraserStroke.current;
      if (draft) {
        eraseFeatureSections(
          draft.stroke,
          [...draft.pathIds],
          [...draft.terrainIds],
        );
        activeEraserStroke.current = null;
        setDraftEraserStroke(null);
      }
      return;
    }
    handleDrawingEnd();
  };

  const handleCanvasPointerLeave = () => {
    handleCanvasPointerEnd();
    setEraserPosition(null);
    setBrushPosition(null);
  };

  const handleStageClick = (
    event: KonvaEventObject<MouseEvent | TouchEvent>,
  ) => {
    if (
      selectedTool === "terrain" ||
      selectedTool === "path" ||
      selectedTool === "shape" ||
      selectedTool === "eraser"
    ) {
      return;
    }
    const stage = event.target.getStage();
    if (!stage) return;

    const position = getMapPositionAtPointer(stage);
    if (
      !position ||
      selectedTool === "select" ||
      (selectedTool !== "dock" &&
        !isPointInsideIsland(position.x, position.y, coastlinePoints) &&
        !isPointInsideIsland(position.x, position.y, peninsulaPolygonPoints))
    ) {
      selectObject(null);
      return;
    }

    const objectType =
      selectedTool === "buildings" ? selectedBuildingType : selectedTool;
    const placementLimit = getObjectPlacementLimit(objectType);
    if (
      placementLimit !== null &&
      objects.filter((object) => object.type === objectType).length >=
        placementLimit
    ) {
      return;
    }
    const footprint =
      objectType === "bridge"
        ? objectFootprints.bridge
        : objectType === "incline"
          ? objectFootprints.incline
          : objectType === "rock" && selectedRockSize === "small"
            ? smallRockFootprint
            : objectFootprints[objectType];
    let objectPosition = position;
    let objectRotation: number | undefined;

    setPlacementMessage(null);
    if (objectType === "bridge") {
      const crossing = getNearestPointOnPaths(position, riverCenterlines);
      if (!crossing || crossing.distance > riverPlacementTolerance) {
        setPlacementMessage({
          tool: "bridge",
          text: "Place bridges directly on a river to cross between its banks.",
        });
        selectObject(null);
        return;
      }
      objectPosition = crossing.point;
      objectRotation = ((crossing.angle + Math.PI / 2) * 180) / Math.PI;
    } else if (objectType === "incline") {
      const crossing = getNearestPointOnPaths(position, cliffCenterlines);
      if (!crossing || crossing.distance > cliffPlacementTolerance) {
        setPlacementMessage({
          tool: "incline",
          text: "Place inclines across a cliff edge. Draw a low or high cliff first.",
        });
        selectObject(null);
        return;
      }
      objectPosition = crossing.point;
      objectRotation = (crossing.angle * 180) / Math.PI;
    }

    const width = footprint.width * worldUnitsPerTile;
    const height = footprint.height * worldUnitsPerTile;

    addObject({
      id: crypto.randomUUID(),
      x: Math.max(
        width / 2,
        Math.min(mapWidth - width / 2, objectPosition.x),
      ),
      y: Math.max(
        height / 2,
        Math.min(mapHeight - height / 2, objectPosition.y),
      ),
      width,
      height,
      type: objectType,
      ...(objectRotation === undefined ? {} : { rotation: objectRotation }),
      ...(objectType === "rock" ? { rockSize: selectedRockSize } : {}),
      ...(objectType === "airport"
        ? { airportColor: selectedAirportColor }
        : {}),
      ...(objectType === "flower"
        ? {
            flowerSpecies: selectedFlowerSpecies,
            flowerColor: selectedFlowerColor,
          }
        : {}),
      ...(objectType === "produce" ? { produceId: selectedProduceId } : {}),
      ...(objectType === "tree" ? { fruitTreeType: selectedFruitTreeType } : {}),
      ...(objectType === "villager-home"
        ? {
            villagerHouseDesign: {
              ...villagerHouseDesign,
              exteriorRemodeled: houseRemodelingUnlocked,
            },
          }
        : {}),
    });
  };

  const activeBrushShape =
    selectedTool === "path"
      ? pathBrushShape
      : selectedTool === "terrain"
        ? terrainBrushShape
        : undefined;
  const activeBrushWidth =
    selectedTool === "path" ? 25 : getTerrainBrushWidth(selectedTerrainType);

  return (
    <div className="canvas-frame">
      <div className="canvas-heading">
        <div>
          <span className="eyebrow">DESIGN CANVAS</span>
          <h2>{islandName}</h2>
        </div>
        <div className="canvas-heading-meta">
          <select
            className="layout-select"
            aria-label="Default island layout"
            value={riverLayout}
            onChange={(event) => {
              const layout = event.currentTarget.value;
              if (
                layout === "east" ||
                layout === "south" ||
                layout === "west"
              ) {
                setRiverLayout(layout);
              }
            }}
          >
            <option value="east">East river</option>
            <option value="south">South river</option>
            <option value="west">West river</option>
          </select>
          <span className="map-size" title="7 acres wide by 6 acres high">
            112 × 96 tiles
          </span>
          <span className="map-core-size" title="5 acres by 4 acres inside the coast">
            80 × 64 core
          </span>
          <span className="map-live-dot" />
          <span>Ready to design</span>
        </div>
      </div>

      <div
        className={`canvas-stage-wrap${selectedTool === "terrain" ? " is-drawing-terrain" : ""}${selectedTool === "path" ? " is-drawing-path" : ""}${selectedTool === "eraser" ? " is-erasing" : ""}${selectedTool === "shape" ? " is-shaping-island" : ""}`}
        ref={containerRef}
      >
        <div
          className={`canvas-placement-message${placementMessage?.tool === selectedTool ? " is-visible" : ""}`}
          role="status"
          aria-live="polite"
        >
          {placementMessage?.tool === selectedTool ? placementMessage.text : ""}
        </div>
        {viewport.width > 0 && viewport.height > 0 && (
          <Stage
            width={viewport.width}
            height={viewport.height}
            x={view.x}
            y={view.y}
            scaleX={view.scale}
            scaleY={view.scale}
            draggable={
              selectedTool !== "terrain" &&
              selectedTool !== "path" &&
              selectedTool !== "eraser" &&
              selectedTool !== "shape"
            }
            onWheel={handleWheel}
            onMouseDown={handleCanvasPointerStart}
            onMouseMove={handleCanvasPointerMove}
            onMouseUp={handleCanvasPointerEnd}
            onMouseLeave={handleCanvasPointerLeave}
            onTouchStart={handleCanvasPointerStart}
            onTouchMove={handleCanvasPointerMove}
            onTouchEnd={handleCanvasPointerEnd}
            onClick={handleStageClick}
            onTap={handleStageClick}
            onDragEnd={(event) => {
              if (event.target !== event.currentTarget) return;
              setView((current) => ({
                ...current,
                x: event.target.x(),
                y: event.target.y(),
              }));
            }}
          >
            <Layer>
              <Rect
                x={0}
                y={0}
                width={mapWidth}
                height={mapHeight}
                fill="#a9d3dc"
                listening={false}
              />
              {oceanWaves.map((points, index) => (
                <Line
                  key={`wave-${index}`}
                  points={points}
                  stroke="#e4f4ef"
                  strokeWidth={3}
                  opacity={0.55}
                  tension={0.45}
                  listening={false}
                />
              ))}
              <Line
                points={coastlinePoints}
                closed
                fill="#ead5a2"
                stroke="#f5edcf"
                strokeWidth={8}
                tension={0.25}
                listening={false}
              />
              <Line
                points={landPoints}
                closed
                fill="#b5cf91"
                stroke="#9dbd7d"
                strokeWidth={2}
                tension={0.25}
                listening={false}
              />
              <Line
                points={peninsulaPolygonPoints}
                closed
                fill="#b5cf91"
                tension={0.22}
                listening={false}
              />
              <Line
                points={peninsulaOutlinePoints}
                stroke="#9dbd7d"
                strokeWidth={2}
                lineCap="round"
                lineJoin="round"
                tension={0.22}
                listening={false}
              />
              <Group listening={false}>
                {Array.from({ length: tileCountWidth + 1 }, (_, index) => {
                  const isAcreBoundary = index % tilesPerAcre === 0;
                  return (
                    <Line
                      key={`vertical-tile-${index}`}
                      points={[
                        index * worldUnitsPerTile,
                        0,
                        index * worldUnitsPerTile,
                        mapHeight,
                      ]}
                      stroke={isAcreBoundary ? "#fff8df" : "#f4f3df"}
                      strokeWidth={isAcreBoundary ? 1.5 : 0.65}
                      opacity={isAcreBoundary ? 0.48 : 0.18}
                      listening={false}
                    />
                  );
                })}
                {Array.from({ length: tileCountHeight + 1 }, (_, index) => {
                  const isAcreBoundary = index % tilesPerAcre === 0;
                  return (
                    <Line
                      key={`horizontal-tile-${index}`}
                      points={[
                        0,
                        index * worldUnitsPerTile,
                        mapWidth,
                        index * worldUnitsPerTile,
                      ]}
                      stroke={isAcreBoundary ? "#fff8df" : "#f4f3df"}
                      strokeWidth={isAcreBoundary ? 1.5 : 0.65}
                      opacity={isAcreBoundary ? 0.48 : 0.18}
                      listening={false}
                    />
                  );
                })}
                {rows.map((row, index) => (
                  <Text
                    key={`grid-row-label-${row}`}
                    x={14}
                    y={index * blockSize + blockSize / 2 - 7}
                    width={18}
                    height={14}
                    text={row}
                    fontSize={11}
                    fontStyle="bold"
                    fill="#4d887c"
                    opacity={0.72}
                    align="center"
                    verticalAlign="middle"
                    listening={false}
                  />
                ))}
                {columns.map((column, index) => (
                  <Text
                    key={`grid-column-label-${column}`}
                    x={index * blockSize + blockSize / 2 - 7}
                    y={mapHeight - 20}
                    width={14}
                    height={14}
                    text={column}
                    fontSize={11}
                    fontStyle="bold"
                    fill="#4d887c"
                    opacity={0.72}
                    align="center"
                    verticalAlign="middle"
                    listening={false}
                  />
                ))}
              </Group>

              <Group
                listening={false}
                clipFunc={(context) => {
                  context.beginPath();
                  context.moveTo(landPoints[0], landPoints[1]);
                  for (let index = 2; index < landPoints.length; index += 2) {
                    context.lineTo(landPoints[index], landPoints[index + 1]);
                  }
                  context.closePath();
                  context.moveTo(
                    peninsulaPolygonPoints[0],
                    peninsulaPolygonPoints[1],
                  );
                  for (
                    let index = 2;
                    index < peninsulaPolygonPoints.length;
                    index += 2
                  ) {
                    context.lineTo(
                      peninsulaPolygonPoints[index],
                      peninsulaPolygonPoints[index + 1],
                    );
                  }
                  context.closePath();
                  context.clip();
                }}
              >
                {[...terrainFeatures, ...(draftTerrainFeature ? [draftTerrainFeature] : [])].map(
                  (feature) => {
                    if (feature.type === "pond" && feature.brushShape === undefined) {
                      const pondPoints = getPondShapePoints(feature.points);
                      if (pondPoints.length === 0) return null;
                      return (
                        <MaskedFeature
                          key={feature.id}
                          erasures={getFeatureErasures(feature, "terrain")}
                        >
                          <Line
                            points={pondPoints}
                            closed
                            fill="#72bbcd"
                            tension={0.25}
                            listening={false}
                          />
                        </MaskedFeature>
                      );
                    }

                    const points = feature.points.flatMap(({ x, y }) => [x, y]);
                    if (points.length < 4 && feature.brushShape === undefined) {
                      return null;
                    }

                    if (isCliffTerrainType(feature.type)) {
                      const cliffColor =
                        feature.type === "cliff-low"
                          ? "#91ad7e"
                          : feature.type === "cliff-high"
                            ? "#466c45"
                            : "#66875b";

                      return (
                        <MaskedFeature
                          key={feature.id}
                          erasures={getFeatureErasures(feature, "terrain")}
                        >
                          <BrushStroke
                            points={feature.points}
                            shape={feature.brushShape}
                            color={cliffColor}
                            width={42}
                            tension={0.25}
                          />
                        </MaskedFeature>
                      );
                    }

                    const waterfallMark =
                      feature.type === "waterfall"
                        ? getWaterfallMarkPoints(feature.points)
                        : [];
                    return (
                      <MaskedFeature
                        key={feature.id}
                        erasures={getFeatureErasures(feature, "terrain")}
                      >
                        <BrushStroke
                          points={feature.points}
                          shape={feature.brushShape}
                          color="#72bbcd"
                          width={30}
                          tension={0.3}
                        />
                        {waterfallMark.length > 0 && (
                          <Line
                            points={waterfallMark}
                            stroke="#f4fff8"
                            strokeWidth={5}
                            lineCap="round"
                            listening={false}
                          />
                        )}
                      </MaskedFeature>
                    );
                  },
                )}
              </Group>

              <Group listening={false}>
                <Line
                  points={northRockPolygonPoints}
                  closed
                  fill="#747b71"
                  stroke="#4e584f"
                  strokeWidth={3}
                  tension={0.08}
                  listening={false}
                />
                <Line
                  points={flattenBoundary(
                    northRockArcPoints.map(({ outer }) => outer),
                  )}
                  stroke="#a9ae9f"
                  strokeWidth={3}
                  listening={false}
                />
                <Line
                  points={flattenBoundary(
                    northRockArcPoints.map(({ inner }) => inner),
                  )}
                  stroke="#414941"
                  strokeWidth={5}
                  listening={false}
                />
                {northRockCracks.map((points, index) => (
                  <Line
                    key={`north-cliff-crack-${index}`}
                    points={points}
                    stroke="#535c53"
                    strokeWidth={2}
                    lineCap="round"
                    lineJoin="round"
                    listening={false}
                  />
                ))}
                <Line
                  points={beachPolygonPoints}
                  closed
                  fill="#f2d89e"
                  stroke="#dfc184"
                  strokeWidth={2}
                  tension={0.18}
                  listening={false}
                />
                {beachCliffWalls.map((points, index) => (
                  <Group key={`hidden-beach-cliff-${index}`}>
                    <Line
                      points={flattenBoundary(points)}
                      stroke="#3f4942"
                      strokeWidth={9}
                      lineCap="square"
                      listening={false}
                    />
                    <Line
                      points={flattenBoundary(points)}
                      stroke="#9ba393"
                      strokeWidth={1.5}
                      lineCap="square"
                      listening={false}
                    />
                  </Group>
                ))}
                <Line
                  points={[
                    beachIslandEdge.x,
                    beachIslandEdge.y,
                    beachEntrance.x,
                    beachEntrance.y,
                    beachCenter.x,
                    beachCenter.y,
                  ]}
                  stroke="#e4c782"
                  strokeWidth={12}
                  lineCap="round"
                  lineJoin="round"
                  listening={false}
                />
              </Group>

              <Group
                listening={false}
                clipFunc={(context) => {
                  context.beginPath();
                  context.moveTo(landPoints[0], landPoints[1]);
                  for (let index = 2; index < landPoints.length; index += 2) {
                    context.lineTo(landPoints[index], landPoints[index + 1]);
                  }
                  context.closePath();
                  context.moveTo(
                    peninsulaPolygonPoints[0],
                    peninsulaPolygonPoints[1],
                  );
                  for (
                    let index = 2;
                    index < peninsulaPolygonPoints.length;
                    index += 2
                  ) {
                    context.lineTo(
                      peninsulaPolygonPoints[index],
                      peninsulaPolygonPoints[index + 1],
                    );
                  }
                  context.closePath();
                  context.clip();
                }}
              >
                <Group listening={false}>
                  {renderedPathFeatures.map((feature) => {
                    if (
                      feature.points.length < 2 &&
                      feature.brushShape === undefined
                    ) {
                      return null;
                    }
                    const style = pathStyles[feature.material];

                    return (
                      <MaskedFeature
                        key={`path-edge-${feature.id}`}
                        erasures={getFeatureErasures(feature, "path")}
                      >
                        <BrushStroke
                          points={feature.points}
                          shape={feature.brushShape}
                          color={style.edge}
                          width={25}
                          tension={0.2}
                        />
                      </MaskedFeature>
                    );
                  })}
                </Group>
                <Group listening={false}>
                  {renderedPathFeatures.map((feature) => {
                    if (
                      feature.points.length < 2 &&
                      feature.brushShape === undefined
                    ) {
                      return null;
                    }
                    const style = pathStyles[feature.material];

                    return (
                      <MaskedFeature
                        key={`path-surface-${feature.id}`}
                        erasures={getFeatureErasures(feature, "path")}
                      >
                        <BrushStroke
                          points={feature.points}
                          shape={feature.brushShape}
                          color={style.surface}
                          width={19}
                          tension={0.2}
                        />
                      </MaskedFeature>
                    );
                  })}
                </Group>
              </Group>

              <Group
                x={boatPosition.x}
                y={boatPosition.y}
                rotation={boatRotation}
                listening={false}
              >
                <Line
                  points={[-14, 0, -10, 7, 10, 7, 14, 0]}
                  closed
                  fill="#80583a"
                  stroke="#4f3d31"
                  strokeWidth={1.5}
                  lineJoin="round"
                  listening={false}
                />
                <Line
                  points={[-9, 1, 9, 1]}
                  stroke="#d6b989"
                  strokeWidth={2}
                  lineCap="round"
                  listening={false}
                />
                <Line
                  points={[0, 0, 0, -18]}
                  stroke="#5b4b3b"
                  strokeWidth={2}
                  lineCap="round"
                  listening={false}
                />
                <Line
                  points={[1, -17, 1, -2, 11, -2]}
                  closed
                  fill="#f3ead4"
                  stroke="#746d5c"
                  strokeWidth={1}
                  lineJoin="round"
                  listening={false}
                />
                <Line
                  points={[-1, -13, -1, -2, -8, -2]}
                  closed
                  fill="#d9e3da"
                  stroke="#746d5c"
                  strokeWidth={1}
                  lineJoin="round"
                  listening={false}
                />
              </Group>

              {riverMouthLayouts.map(({ riverMouth, points }) => {
                return (
                  <Group key={`river-${riverMouth.id}`} listening={false}>
                    <Line
                      points={points}
                      stroke="#d7c18e"
                      strokeWidth={36}
                      lineCap="round"
                      lineJoin="round"
                      tension={0.35}
                      listening={false}
                    />
                    <Line
                      points={points}
                      stroke="#72bbcd"
                      strokeWidth={30}
                      lineCap="round"
                      lineJoin="round"
                      tension={0.35}
                      listening={false}
                    />
                  </Group>
                );
              })}

              {riverMouthLayouts.map(({ riverMouth, coast }) => {
                return (
                  <Group
                    key={riverMouth.id}
                    x={coast.x}
                    y={coast.y}
                    draggable={
                      selectedTool !== "terrain" &&
                      selectedTool !== "path" &&
                      selectedTool !== "eraser" &&
                      selectedTool !== "shape"
                    }
                    onClick={(event) => {
                      event.cancelBubble = true;
                    }}
                    onTap={(event) => {
                      event.cancelBubble = true;
                    }}
                    onDragEnd={(event) => {
                      moveRiverMouth(
                        riverMouth.id,
                        Math.atan2(
                          event.target.y() - islandCenterY,
                          event.target.x() - islandCenterX,
                        ),
                      );
                    }}
                  >
                    <Circle
                      radius={21}
                      fill="#72bbcd"
                      stroke="#fff7df"
                      strokeWidth={4}
                      shadowColor="#527b83"
                      shadowBlur={8}
                      shadowOpacity={0.2}
                    />
                    <Line
                      points={[-12, -3, -6, -6, 0, -3, 6, -6, 12, -3]}
                      stroke="#effaf4"
                      strokeWidth={2}
                      lineCap="round"
                      tension={0.45}
                      listening={false}
                    />
                    <Line
                      points={[-10, 4, -4, 1, 2, 4, 8, 1, 13, 4]}
                      stroke="#effaf4"
                      strokeWidth={2}
                      lineCap="round"
                      tension={0.45}
                      listening={false}
                    />
                  </Group>
                );
              })}

              {riverMouthLayouts.map(
                ({
                  riverMouth,
                  coast,
                  rotationHandlePosition,
                }) => (
                  <Group
                    key={`river-mouth-rotation-${riverMouth.id}`}
                    x={rotationHandlePosition.x}
                    y={rotationHandlePosition.y}
                    draggable={
                      selectedTool !== "terrain" &&
                      selectedTool !== "path" &&
                      selectedTool !== "eraser" &&
                      selectedTool !== "shape"
                    }
                    onClick={(event) => {
                      event.cancelBubble = true;
                    }}
                    onTap={(event) => {
                      event.cancelBubble = true;
                    }}
                    onDragEnd={(event) => {
                      const currentHandleAngle = Math.atan2(
                        rotationHandlePosition.y - coast.y,
                        rotationHandlePosition.x - coast.x,
                      );
                      const handleAngle = Math.atan2(
                        event.target.y() - coast.y,
                        event.target.x() - coast.x,
                      );
                      moveRiverMouthRotation(
                        riverMouth.id,
                        constrainShoreRotation(
                          (riverMouth.rotation ?? 0) +
                            handleAngle -
                            currentHandleAngle,
                        ),
                      );
                    }}
                  >
                    <Circle
                      radius={10}
                      fill="#f3ead4"
                      stroke="#4d95a6"
                      strokeWidth={2}
                      shadowColor="#527b83"
                      shadowBlur={6}
                      shadowOpacity={0.2}
                    />
                    <Text
                      x={-5}
                      y={-7}
                      width={10}
                      height={14}
                      text="R"
                      fontSize={9}
                      fontStyle="bold"
                      fill="#327f90"
                      align="center"
                      verticalAlign="middle"
                      listening={false}
                    />
                  </Group>
                ),
              )}

              <Group
                x={peninsulaCoastCenter.x}
                y={peninsulaCoastCenter.y}
                draggable={
                  selectedTool !== "terrain" &&
                  selectedTool !== "path" &&
                  selectedTool !== "eraser" &&
                  selectedTool !== "shape"
                }
                onClick={(event) => {
                  event.cancelBubble = true;
                }}
                onTap={(event) => {
                  event.cancelBubble = true;
                }}
                onDragEnd={(event) => {
                  movePeninsula(
                    constrainPeninsulaAngle(
                      Math.atan2(
                        event.target.y() - islandCenterY,
                        event.target.x() - islandCenterX,
                      ),
                    ),
                  );
                }}
              >
                <Circle
                  radius={12}
                  fill="#7fa96e"
                  stroke="#fff7df"
                  strokeWidth={3}
                  shadowColor="#527b43"
                  shadowBlur={8}
                  shadowOpacity={0.2}
                />
                <Text
                  x={-6}
                  y={-8}
                  width={12}
                  height={16}
                  text="P"
                  fontSize={11}
                  fontStyle="bold"
                  fill="#fff9e9"
                  align="center"
                  verticalAlign="middle"
                  listening={false}
                />
              </Group>

              <Group
                x={peninsulaRotationHandlePosition.x}
                y={peninsulaRotationHandlePosition.y}
                draggable={
                  selectedTool !== "terrain" &&
                  selectedTool !== "path" &&
                  selectedTool !== "eraser" &&
                  selectedTool !== "shape"
                }
                onClick={(event) => {
                  event.cancelBubble = true;
                }}
                onTap={(event) => {
                  event.cancelBubble = true;
                }}
                onDragEnd={(event) => {
                  const rotation = Math.atan2(
                    event.target.y() - peninsulaBaseCenter.y,
                    event.target.x() - peninsulaBaseCenter.x,
                  );
                  movePeninsulaRotation(
                    constrainShoreRotation(
                      rotation - peninsulaOutwardAngle,
                    ),
                  );
                }}
              >
                <Circle
                  radius={10}
                  fill="#f3ead4"
                  stroke="#668b5c"
                  strokeWidth={2}
                  shadowColor="#527b43"
                  shadowBlur={6}
                  shadowOpacity={0.2}
                />
                <Text
                  x={-5}
                  y={-7}
                  width={10}
                  height={14}
                  text="R"
                  fontSize={9}
                  fontStyle="bold"
                  fill="#567d4d"
                  align="center"
                  verticalAlign="middle"
                  listening={false}
                />
              </Group>

              <Group
                x={beachHandlePosition.x}
                y={beachHandlePosition.y}
                draggable={
                  selectedTool !== "terrain" &&
                  selectedTool !== "path" &&
                  selectedTool !== "eraser" &&
                  selectedTool !== "shape"
                }
                onClick={(event) => {
                  event.cancelBubble = true;
                }}
                onTap={(event) => {
                  event.cancelBubble = true;
                }}
                onDragEnd={(event) => {
                  const angle = Math.atan2(
                    event.target.y() - islandCenterY,
                    event.target.x() - islandCenterX,
                  );
                  moveHiddenBeach(
                    clamp(angle, hiddenBeachMinAngle, hiddenBeachMaxAngle),
                  );
                }}
              >
                <Circle
                  radius={14}
                  fill="#d29355"
                  stroke="#fff7df"
                  strokeWidth={3}
                  shadowColor="#765c39"
                  shadowBlur={8}
                  shadowOpacity={0.2}
                />
                <Text
                  x={-7}
                  y={-9}
                  width={14}
                  height={18}
                  text="H"
                  fontSize={12}
                  fontStyle="bold"
                  fill="#fff9e9"
                  align="center"
                  verticalAlign="middle"
                  listening={false}
                />
              </Group>

              {objects.map((object) => {
                const visual = objectVisuals[object.type];
                const isSelected = object.id === selectedObjectId;
                const iconSize =
                  object.type === "produce"
                    ? Math.min(
                        42,
                        Math.min(object.width, object.height) * 1.12,
                      )
                    : Math.min(
                        96,
                        Math.min(object.width, object.height) * 0.78,
                      );

                return (
                  <Group
                    key={object.id}
                    ref={(node) => {
                      if (isSelected) selectedObjectNode.current = node;
                    }}
                    x={object.x}
                    y={object.y}
                    rotation={object.rotation ?? 0}
                    draggable={
                      selectedTool !== "terrain" &&
                      selectedTool !== "path" &&
                      selectedTool !== "eraser" &&
                      selectedTool !== "shape"
                    }
                    onDragStart={() => selectObject(object.id)}
                    onClick={(event) => {
                      event.cancelBubble = true;
                      selectObject(object.id);
                    }}
                    onTap={(event) => {
                      event.cancelBubble = true;
                      selectObject(object.id);
                    }}
                    onDragEnd={(event) => {
                      const draggedPosition = {
                        x: event.target.x(),
                        y: event.target.y(),
                      };
                      const constrainedFeature =
                        object.type === "bridge"
                          ? getNearestPointOnPaths(
                              draggedPosition,
                              riverCenterlines,
                            )
                          : object.type === "incline"
                            ? getNearestPointOnPaths(
                                draggedPosition,
                                cliffCenterlines,
                              )
                            : null;
                      const tolerance =
                        object.type === "bridge"
                          ? riverPlacementTolerance
                          : cliffPlacementTolerance;

                      if (
                        constrainedFeature &&
                        constrainedFeature.distance <= tolerance
                      ) {
                        const rotation =
                          object.type === "bridge"
                            ? ((constrainedFeature.angle + Math.PI / 2) * 180) /
                              Math.PI
                            : undefined;
                        resizeObject(
                          object.id,
                          constrainedFeature.point.x,
                          constrainedFeature.point.y,
                          object.width,
                          object.height,
                          rotation,
                        );
                      } else if (
                        object.type === "bridge" ||
                        object.type === "incline"
                      ) {
                        event.target.position({ x: object.x, y: object.y });
                      } else {
                        const x = Math.max(
                          object.width / 2,
                          Math.min(
                            mapWidth - object.width / 2,
                            draggedPosition.x,
                          ),
                        );
                        const y = Math.max(
                          object.height / 2,
                          Math.min(
                            mapHeight - object.height / 2,
                            draggedPosition.y,
                          ),
                        );
                        moveObject(object.id, x, y);
                      }
                    }}
                    onTransformEnd={(event) => {
                      const node = event.target;
                      const width = Math.max(
                        minObjectWidth,
                        object.width * node.scaleX(),
                      );
                      const height = Math.max(
                        minObjectHeight,
                        object.height * node.scaleY(),
                      );
                      const x = Math.max(
                        width / 2,
                        Math.min(mapWidth - width / 2, node.x()),
                      );
                      const y = Math.max(
                        height / 2,
                        Math.min(mapHeight - height / 2, node.y()),
                      );

                      node.scale({ x: 1, y: 1 });
                      resizeObject(
                        object.id,
                        x,
                        y,
                        width,
                        height,
                        object.type === "dock" || object.type === "incline"
                          ? node.rotation()
                          : undefined,
                      );
                    }}
                  >
                    <Rect
                      x={-object.width / 2}
                      y={-object.height / 2}
                      width={object.width}
                      height={object.height}
                      fill="rgba(255, 255, 255, 0.001)"
                      listening={
                        selectedTool !== "terrain" &&
                        selectedTool !== "path" &&
                        selectedTool !== "eraser" &&
                        selectedTool !== "shape"
                      }
                    />
                    {object.type === "nooks-cranny" ? (
                      <NooksCrannyVisual
                        width={object.width}
                        height={object.height}
                      />
                    ) : object.type === "able-sisters" ? (
                      <AbleSistersVisual
                        width={object.width}
                        height={object.height}
                      />
                    ) : object.type === "museum" ? (
                      <MuseumVisual
                        width={object.width}
                        height={object.height}
                      />
                    ) : object.type === "hotel" ? (
                      <HotelVisual
                        width={object.width}
                        height={object.height}
                      />
                    ) : object.type === "airport" ? (
                      <AirportVisual
                        width={object.width}
                        height={object.height}
                        color={object.airportColor ?? "yellow"}
                      />
                    ) : object.type === "resident-services" ? (
                      <ResidentServicesVisual
                        width={object.width}
                        height={object.height}
                      />
                    ) : object.type === "produce" ? (
                      <ProduceVisual
                        produceId={object.produceId ?? "carrot"}
                        size={iconSize}
                      />
                    ) : object.type === "tree" &&
                      object.fruitTreeType === "pine" ? (
                      <PineTreeVisual size={iconSize} />
                    ) : object.type === "tree" &&
                      object.fruitTreeType &&
                      object.fruitTreeType !== "regular" &&
                      object.fruitTreeType !== "pine" ? (
                      <Group listening={false}>
                        <Text
                          x={-object.width / 2}
                          y={-object.height / 2}
                          width={object.width}
                          height={object.height}
                          text={
                            object.fruitTreeType === "coconut" ? "🌴" : "🌳"
                          }
                          fontSize={iconSize}
                          align="center"
                          verticalAlign="middle"
                        />
                        {object.fruitTreeType !== "coconut" && (
                          <Text
                            x={object.width * 0.12}
                            y={-object.height * 0.35}
                            width={iconSize * 0.52}
                            height={iconSize * 0.52}
                            text={produceEmojis[object.fruitTreeType]}
                            fontSize={iconSize * 0.42}
                            align="center"
                            verticalAlign="middle"
                          />
                        )}
                      </Group>
                    ) : object.type === "flower" ? (
                      <Group
                        x={-21}
                        y={-21}
                        scaleX={iconSize / 42}
                        scaleY={iconSize / 42}
                        listening={false}
                      >
                        <Line
                          points={[0, 3, 0, 25]}
                          stroke="#4f9958"
                          strokeWidth={3}
                          lineCap="round"
                        />
                        <Line
                          points={[0, 18, -9, 14, -8, 20, -1, 23]}
                          closed
                          fill="#66a96b"
                          stroke="#4f9958"
                          strokeWidth={1}
                          lineJoin="round"
                        />
                        <Line
                          points={[0, 22, 9, 17, 8, 23, 1, 26]}
                          closed
                          fill="#66a96b"
                          stroke="#4f9958"
                          strokeWidth={1}
                          lineJoin="round"
                        />
                        {[0, 1, 2, 3, 4, 5].map((petal) => {
                          const angle = (petal * Math.PI) / 3;
                          const color = object.flowerColor ?? "red";
                          return (
                            <Circle
                              key={petal}
                              x={Math.cos(angle) * 7}
                              y={Math.sin(angle) * 7}
                              radius={5.5}
                              fill={flowerPetalColors[color]}
                              stroke={
                                color === "white" ? "#d9d4c2" : undefined
                              }
                              strokeWidth={color === "white" ? 1 : 0}
                            />
                          );
                        })}
                        <Circle
                          radius={3.5}
                          fill="#f3d16b"
                          stroke="#d8aa47"
                          strokeWidth={0.8}
                        />
                      </Group>
                    ) : object.type === "campsite" ? (
                      <Group
                        x={-18}
                        y={-18}
                        scaleX={object.width / 36}
                        scaleY={object.height / 36}
                        listening={false}
                      >
                        <Line
                          points={[-16, 16, 0, -17, 16, 16]}
                          closed
                          fill="#d98b52"
                          stroke="#684e39"
                          strokeWidth={2.5}
                          lineJoin="round"
                        />
                        <Line
                          points={[-3, 16, 0, 7, 3, 16]}
                          closed
                          fill="#f2d89e"
                          stroke="#684e39"
                          strokeWidth={1.2}
                          lineJoin="round"
                        />
                        <Line
                          points={[0, -16, 0, 16]}
                          stroke="#684e39"
                          strokeWidth={2}
                          lineCap="round"
                        />
                        <Line
                          points={[-18, 19, 22, 19]}
                          stroke="#5d8256"
                          strokeWidth={2}
                          lineCap="round"
                        />
                        <Line
                          points={[17, 17, 20, 9, 23, 17]}
                          closed
                          fill="#f4c85f"
                          stroke="#a86448"
                          strokeWidth={1.5}
                          lineJoin="round"
                        />
                      </Group>
                    ) : object.type === "villager-home" &&
                      object.villagerHouseDesign?.exteriorRemodeled ? (
                      <Group
                        x={-21}
                        y={-21}
                        scaleX={iconSize / 42}
                        scaleY={iconSize / 42}
                        listening={false}
                      >
                        <Line
                          points={houseRoofPoints[object.villagerHouseDesign.shape]}
                          closed
                          fill={getHouseColor(object.villagerHouseDesign.roofColor)}
                          stroke="#62564a"
                          strokeWidth={1.5}
                          lineJoin="round"
                        />
                        <Rect
                          x={-14}
                          y={0}
                          width={28}
                          height={19}
                          fill={getHouseColor(object.villagerHouseDesign.sidingColor)}
                          stroke="#62564a"
                          strokeWidth={1.5}
                          cornerRadius={
                            object.villagerHouseDesign.shape === "storybook"
                              ? 3
                              : 1
                          }
                        />
                        <Rect
                          x={-10}
                          y={5}
                          width={5}
                          height={5}
                          fill="#eaf4e6"
                          stroke="#7b7569"
                          strokeWidth={1}
                        />
                        <Rect
                          x={5}
                          y={5}
                          width={5}
                          height={5}
                          fill="#eaf4e6"
                          stroke="#7b7569"
                          strokeWidth={1}
                        />
                        <Rect
                          x={-3}
                          y={9}
                          width={6}
                          height={10}
                          fill={getHouseColor(object.villagerHouseDesign.doorColor)}
                          stroke={
                            object.villagerHouseDesign.doorStyle === "ornate"
                              ? "#d4ad55"
                              : "#62564a"
                          }
                          strokeWidth={1}
                          cornerRadius={
                            object.villagerHouseDesign.doorStyle === "rounded" ||
                            object.villagerHouseDesign.doorStyle === "arched"
                              ? 3
                              : 0
                          }
                        />
                        {object.villagerHouseDesign.doorDecoration === "wreath" ? (
                          <Circle
                            x={0}
                            y={12}
                            radius={2}
                            fill="#6f9a61"
                            stroke="#e0c872"
                            strokeWidth={0.8}
                          />
                        ) : object.villagerHouseDesign.doorDecoration ===
                          "nameplate" ? (
                          <Rect
                            x={4}
                            y={10}
                            width={4}
                            height={2}
                            fill="#e4d18e"
                            stroke="#8c7c53"
                            strokeWidth={0.5}
                          />
                        ) : null}
                      </Group>
                    ) : object.type === "villager-home" ? (
                      <CottageHomeVisual
                        width={object.width}
                        height={object.height}
                        isPlayerHome={false}
                      />
                    ) : object.type === "player-home" ? (
                      <CottageHomeVisual
                        width={object.width}
                        height={object.height}
                        isPlayerHome
                      />
                    ) : object.type === "bridge" ? (
                      <Group
                        x={-object.width / 2}
                        y={-object.height / 2}
                        listening={false}
                      >
                        <Rect
                          width={object.width}
                          height={object.height}
                          fill="#ad7c4c"
                          stroke="#64482f"
                          strokeWidth={2}
                          cornerRadius={3}
                        />
                        {Array.from({ length: 7 }, (_, index) => {
                          const x = (object.width * (index + 1)) / 8;
                          return (
                            <Line
                              key={`bridge-plank-${index}`}
                              points={[
                                x,
                                4,
                                x,
                                object.height - 4,
                              ]}
                              stroke="#805b39"
                              strokeWidth={1.5}
                              listening={false}
                            />
                          );
                        })}
                        {[4, object.height - 4].map((y) => (
                          <Line
                            key={`bridge-rail-${y}`}
                            points={[0, y, object.width, y]}
                            stroke="#5d422c"
                            strokeWidth={3}
                            lineCap="round"
                            listening={false}
                          />
                        ))}
                      </Group>
                    ) : object.type === "incline" ? (
                      <Group
                        x={-object.width / 2}
                        y={-object.height / 2}
                        listening={false}
                      >
                        <Rect
                          width={object.width}
                          height={object.height}
                          fill="#817563"
                          stroke="#5d5549"
                          strokeWidth={1.5}
                          cornerRadius={2}
                        />
                        {Array.from({ length: 5 }, (_, index) => (
                          <Rect
                            key={`incline-step-${index}`}
                            x={object.width * 0.13}
                            y={object.height * (0.06 + index * 0.176)}
                            width={object.width * 0.74}
                            height={object.height * 0.15}
                            fill={index % 2 === 0 ? "#d9ccb2" : "#cbbca1"}
                            stroke="#a3947b"
                            strokeWidth={0.8}
                          />
                        ))}
                        {[0.08, 0.92].map((fraction) => (
                          <Line
                            key={`incline-side-${fraction}`}
                            points={[
                              object.width * fraction,
                              object.height * 0.04,
                              object.width * fraction,
                              object.height * 0.96,
                            ]}
                            stroke="#b1a28b"
                            strokeWidth={1.5}
                            lineCap="round"
                          />
                        ))}
                      </Group>
                    ) : object.type === "dock" ? (
                      <Group
                        x={-object.width / 2}
                        y={-object.height / 2}
                        listening={false}
                      >
                        <Rect
                          width={object.width}
                          height={object.height}
                          fill="#ad7c4c"
                          stroke="#64482f"
                          strokeWidth={2}
                          cornerRadius={Math.min(
                            4,
                            object.width / 8,
                            object.height / 8,
                          )}
                        />
                        {Array.from({ length: 5 }, (_, index) => {
                          const fraction = (index + 1) / 6;
                          const points =
                            object.width >= object.height
                              ? [
                                  object.width * fraction,
                                  0,
                                  object.width * fraction,
                                  object.height,
                                ]
                              : [
                                  0,
                                  object.height * fraction,
                                  object.width,
                                  object.height * fraction,
                                ];

                          return (
                            <Line
                              key={index}
                              points={points}
                              stroke="#805b39"
                              strokeWidth={1.5}
                              listening={false}
                            />
                          );
                        })}
                        {[
                          { x: 4, y: 4 },
                          { x: object.width - 4, y: 4 },
                          { x: 4, y: object.height - 4 },
                          { x: object.width - 4, y: object.height - 4 },
                        ].map(({ x, y }, index) => (
                          <Circle
                            key={index}
                            x={x}
                            y={y}
                            radius={3}
                            fill="#60442d"
                            stroke="#d4aa73"
                            strokeWidth={1}
                            listening={false}
                          />
                        ))}
                      </Group>
                    ) : object.type === "rock" ? (
                      <Group
                        x={-object.width / 2}
                        y={-object.height / 2}
                        listening={false}
                      >
                        {object.rockSize === "small" ? (
                          <>
                            <Ellipse
                              x={object.width * 0.5}
                              y={object.height * 0.65}
                              radiusX={object.width * 0.39}
                              radiusY={object.height * 0.2}
                              fill="#59625b"
                              opacity={0.45}
                              listening={false}
                            />
                            <Ellipse
                              x={object.width * 0.5}
                              y={object.height * 0.5}
                              radiusX={object.width * 0.37}
                              radiusY={object.height * 0.38}
                              fill="#858e85"
                              stroke="#566156"
                              strokeWidth={2}
                              listening={false}
                            />
                            <Line
                              points={[
                                object.width * 0.28,
                                object.height * 0.42,
                                object.width * 0.35,
                                object.height * 0.29,
                                object.width * 0.48,
                                object.height * 0.25,
                              ]}
                              stroke="#c3c9bf"
                              strokeWidth={1.5}
                              lineCap="round"
                              tension={0.5}
                              opacity={0.72}
                              listening={false}
                            />
                          </>
                        ) : (
                          <>
                            <Ellipse
                              x={object.width * 0.5}
                              y={object.height * 0.7}
                              radiusX={object.width * 0.43}
                              radiusY={object.height * 0.23}
                              fill="#59625b"
                              opacity={0.45}
                              listening={false}
                            />
                            <Ellipse
                              x={object.width * 0.33}
                              y={object.height * 0.56}
                              radiusX={object.width * 0.29}
                              radiusY={object.height * 0.35}
                              fill="#737b74"
                              stroke="#566156"
                              strokeWidth={2}
                              listening={false}
                            />
                            <Ellipse
                              x={object.width * 0.68}
                              y={object.height * 0.55}
                              radiusX={object.width * 0.3}
                              radiusY={object.height * 0.32}
                              fill="#828a82"
                              stroke="#566156"
                              strokeWidth={2}
                              listening={false}
                            />
                            <Ellipse
                              x={object.width * 0.5}
                              y={object.height * 0.37}
                              radiusX={object.width * 0.23}
                              radiusY={object.height * 0.27}
                              fill="#aeb6ad"
                              stroke="#667068"
                              strokeWidth={1.5}
                              listening={false}
                            />
                            <Line
                              points={[
                                object.width * 0.19,
                                object.height * 0.47,
                                object.width * 0.24,
                                object.height * 0.34,
                                object.width * 0.35,
                                object.height * 0.28,
                                object.width * 0.43,
                                object.height * 0.31,
                              ]}
                              stroke="#c3c9bf"
                              strokeWidth={1.5}
                              lineCap="round"
                              tension={0.5}
                              opacity={0.72}
                              listening={false}
                            />
                            <Line
                              points={[
                                object.width * 0.45,
                                object.height * 0.6,
                                object.width * 0.51,
                                object.height * 0.69,
                                object.width * 0.56,
                                object.height * 0.73,
                              ]}
                              stroke="#606a60"
                              strokeWidth={1.2}
                              lineCap="round"
                              tension={0.5}
                              listening={false}
                            />
                          </>
                        )}
                      </Group>
                    ) : (
                      <Text
                        x={-object.width / 2}
                        y={-object.height / 2}
                        width={object.width}
                        height={object.height}
                        text={visual.emoji}
                        fontSize={iconSize}
                        align="center"
                        verticalAlign="middle"
                        listening={false}
                      />
                    )}
                  </Group>
                );
              })}
              {brushPosition && activeBrushShape === "circle" && (
                <Circle
                  x={brushPosition.x}
                  y={brushPosition.y}
                  radius={activeBrushWidth / 2}
                  fill="rgba(255, 255, 255, 0.12)"
                  stroke="#4f6849"
                  strokeWidth={1.5}
                  listening={false}
                />
              )}
              {brushPosition && activeBrushShape === "square" && (
                <Rect
                  x={brushPosition.x - activeBrushWidth / 2}
                  y={brushPosition.y - activeBrushWidth / 2}
                  width={activeBrushWidth}
                  height={activeBrushWidth}
                  fill="rgba(255, 255, 255, 0.12)"
                  stroke="#4f6849"
                  strokeWidth={1.5}
                  listening={false}
                />
              )}
              {selectedTool === "eraser" && eraserPosition && (
                <Circle
                  x={eraserPosition.x}
                  y={eraserPosition.y}
                  radius={eraserRadius}
                  fill="rgba(176, 108, 104, 0.12)"
                  stroke="#a86461"
                  strokeWidth={2}
                  listening={false}
                />
              )}
              {selectedTool === "shape" && (
                <Group>
                  {stretchHandleAngles.map((angle, index) => {
                    const position = getCoastPosition(angle, activeCoastline);
                    return (
                      <Group
                        key={`stretch-${index}`}
                        x={position.x}
                        y={position.y}
                        draggable
                        dragBoundFunc={(nextPosition) => ({
                          x: clamp(nextPosition.x, 12, mapWidth - 12),
                          y: clamp(nextPosition.y, 12, mapHeight - 12),
                        })}
                        onDragStart={beginCoastlineDrag}
                        onDragMove={(event) =>
                          updateStretchPreview(
                            angle,
                            event.target.x(),
                            event.target.y(),
                          )
                        }
                        onDragEnd={(event) => {
                          const startingCoastline = coastlineDragStart.current;
                          if (!startingCoastline) return;
                          finishCoastlineDrag(
                            getStretchedCoastline(
                              startingCoastline,
                              angle,
                              event.target.x(),
                              event.target.y(),
                            ),
                          );
                        }}
                      >
                        <Circle
                          radius={12}
                          fill="#fffefa"
                          stroke="#4d7957"
                          strokeWidth={3}
                          shadowColor="#35523b"
                          shadowBlur={5}
                          shadowOpacity={0.24}
                        />
                        <Circle radius={4} fill="#6c9666" listening={false} />
                      </Group>
                    );
                  })}
                  {coastlineHandleIndices.map((index) => {
                    const position = activeCoastline[index];
                    return (
                      <Group
                        key={`coastline-${index}`}
                        x={position.x}
                        y={position.y}
                        draggable
                        dragBoundFunc={(nextPosition) => ({
                          x: clamp(nextPosition.x, 12, mapWidth - 12),
                          y: clamp(nextPosition.y, 12, mapHeight - 12),
                        })}
                        onDragStart={beginCoastlineDrag}
                        onDragMove={(event) =>
                          updateReshapePreview(
                            index,
                            event.target.x(),
                            event.target.y(),
                          )
                        }
                        onDragEnd={(event) => {
                          const startingCoastline = coastlineDragStart.current;
                          if (!startingCoastline) return;
                          finishCoastlineDrag(
                            getReshapedCoastline(
                              startingCoastline,
                              index,
                              event.target.x(),
                              event.target.y(),
                            ),
                          );
                        }}
                      >
                        <Circle
                          radius={6}
                          fill="#fffefa"
                          stroke="#6b8c63"
                          strokeWidth={2}
                        />
                      </Group>
                    );
                  })}
                </Group>
              )}
              <Transformer
                ref={transformerRef}
                visible={selectedTool === "select"}
                rotateEnabled={objects.some(
                  (object) =>
                    object.id === selectedObjectId &&
                    (object.type === "dock" || object.type === "incline"),
                )}
                flipEnabled={false}
                keepRatio
                enabledAnchors={[
                  "top-left",
                  "top-right",
                  "bottom-left",
                  "bottom-right",
                ]}
                anchorSize={8}
                anchorFill="#fffefa"
                anchorStroke="#64845b"
                anchorStrokeWidth={2}
                borderEnabled={false}
                boundBoxFunc={(oldBox, newBox) =>
                  newBox.width < minObjectWidth ||
                  newBox.height < minObjectHeight ||
                  newBox.width > mapWidth ||
                  newBox.height > mapHeight
                    ? oldBox
                    : newBox
                }
              />
            </Layer>
          </Stage>
        )}

        <div className="canvas-controls" aria-label="Canvas controls">
          <button
            type="button"
            className="canvas-control"
            aria-label="Zoom out"
            title="Zoom out"
            onClick={() => zoomAtCenter(0.85)}
            disabled={view.scale <= minScale}
          >
            <ZoomOut size={17} />
          </button>
          <span className="zoom-level">{Math.round(view.scale * 100)}%</span>
          <button
            type="button"
            className="canvas-control"
            aria-label="Zoom in"
            title="Zoom in"
            onClick={() => zoomAtCenter(1.15)}
            disabled={view.scale >= maxScale}
          >
            <ZoomIn size={17} />
          </button>
          <span className="control-divider" />
          <button
            type="button"
            className="canvas-control"
            aria-label="Fit island to view"
            title="Fit island to view"
            onClick={fitMap}
          >
            <LocateFixed size={17} />
          </button>
        </div>
      </div>

      <div className="canvas-footer">
        {selectedTool === "shape" ? (
          <>
            <span>
              <kbd>Large handles</kbd> stretch the island
            </span>
            <span>
              <kbd>Small points</kbd> reshape the shoreline
            </span>
          </>
        ) : selectedTool === "terrain" ? (
          <>
            <span>
              {terrainBrushShape === undefined ? (
                <><kbd>Drag</kbd> to outline a pond</>
              ) : (
                <><kbd>Click or drag</kbd> to paint terrain</>
              )}
            </span>
            <span>
              <kbd>Scroll</kbd> to zoom
            </span>
          </>
        ) : selectedTool === "path" ? (
          <>
            <span>
              <kbd>Click or drag</kbd> to paint a path
            </span>
            <span>
              <kbd>Scroll</kbd> to zoom
            </span>
          </>
        ) : selectedTool === "eraser" ? (
          <>
            <span>
              <kbd>Click or drag</kbd> {eraserMode === "brush"
                ? "to erase small areas"
                : "to erase whole features"}
            </span>
            <span>
              <kbd>Scroll</kbd> to zoom
            </span>
          </>
        ) : (
          <>
            <span>
              <kbd>Drag</kbd> to move objects
            </span>
            <span>
              <kbd>Select</kbd> then drag corner handles to resize
            </span>
            <span>
              <kbd>Scroll</kbd> to zoom
            </span>
            <span>
              <kbd>Drag empty space</kbd> to pan
            </span>
          </>
        )}
      </div>
    </div>
  );
}
