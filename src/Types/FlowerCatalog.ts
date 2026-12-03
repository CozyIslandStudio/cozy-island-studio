export const flowerColors = [
  "red",
  "white",
  "yellow",
  "orange",
  "pink",
  "purple",
  "black",
  "blue",
  "gold",
  "green",
] as const;

export type FlowerColor = (typeof flowerColors)[number];

export const flowerCatalog = [
  {
    id: "rose",
    label: "Roses",
    singularLabel: "Rose",
    seedColors: ["red", "white", "yellow"],
    hybridColors: ["pink", "orange", "purple", "black", "blue", "gold"],
  },
  {
    id: "hyacinth",
    label: "Hyacinths",
    singularLabel: "Hyacinth",
    seedColors: ["red", "white", "yellow"],
    hybridColors: ["pink", "orange", "blue", "purple"],
  },
  {
    id: "tulip",
    label: "Tulips",
    singularLabel: "Tulip",
    seedColors: ["red", "white", "yellow"],
    hybridColors: ["pink", "orange", "purple", "black"],
  },
  {
    id: "cosmos",
    label: "Cosmos",
    singularLabel: "Cosmos",
    seedColors: ["red", "white", "yellow"],
    hybridColors: ["pink", "orange", "black"],
  },
  {
    id: "lily",
    label: "Lilies",
    singularLabel: "Lily",
    seedColors: ["red", "white", "yellow"],
    hybridColors: ["pink", "orange", "black"],
  },
  {
    id: "mum",
    label: "Mums",
    singularLabel: "Mum",
    seedColors: ["red", "white", "yellow"],
    hybridColors: ["pink", "purple", "green"],
  },
  {
    id: "pansy",
    label: "Pansies",
    singularLabel: "Pansy",
    seedColors: ["red", "white", "yellow"],
    hybridColors: ["orange", "blue", "purple"],
  },
  {
    id: "windflower",
    label: "Windflowers",
    singularLabel: "Windflower",
    seedColors: ["red", "white", "orange"],
    hybridColors: ["pink", "blue", "purple"],
  },
  {
    id: "lily-of-the-valley",
    label: "Lily of the Valley",
    singularLabel: "Lily of the Valley",
    seedColors: [],
    hybridColors: [],
    naturalSpawnColors: ["white"],
    specialNote:
      "No seed or hybrid colors. Naturally spawns on 5-star islands and cannot be bred.",
  },
] as const;

export type FlowerSpecies = (typeof flowerCatalog)[number]["id"];

export type FlowerSpeciesDefinition = (typeof flowerCatalog)[number];

export function getFlowerSpecies(
  species: FlowerSpecies,
): FlowerSpeciesDefinition {
  const definition = flowerCatalog.find((flower) => flower.id === species);
  if (!definition) throw new Error(`Unknown flower species: ${species}`);
  return definition;
}

export function getFlowerColors(species: FlowerSpecies): FlowerColor[] {
  const definition = getFlowerSpecies(species);
  return [
    ...definition.seedColors,
    ...definition.hybridColors,
    ...("naturalSpawnColors" in definition
      ? definition.naturalSpawnColors
      : []),
  ];
}
