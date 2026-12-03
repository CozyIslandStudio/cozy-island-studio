export const nativeFruitOptions = [
  { id: "apple", label: "Apples" },
  { id: "cherry", label: "Cherries" },
  { id: "orange", label: "Oranges" },
  { id: "peach", label: "Peaches" },
  { id: "pear", label: "Pears" },
] as const;

export type NativeFruit = (typeof nativeFruitOptions)[number]["id"];

export type FruitTreeType = "regular" | NativeFruit | "coconut" | "pine";

export const fruitTreeOptions: { id: FruitTreeType; label: string }[] = [
  { id: "regular", label: "Regular Tree" },
  { id: "pine", label: "Pine Tree" },
  { id: "apple", label: "Apple Tree" },
  { id: "cherry", label: "Cherry Tree" },
  { id: "orange", label: "Orange Tree" },
  { id: "peach", label: "Peach Tree" },
  { id: "pear", label: "Pear Tree" },
  { id: "coconut", label: "Coconut Palm" },
];

export const produceGroups = [
  {
    id: "orchard-fruit",
    label: "Orchard Fruits",
    note: "Find other fruits on Mystery Island tours, in Mom's letters, or by trading.",
    items: [
      { id: "apple", label: "Apples" },
      { id: "cherry", label: "Cherries" },
      { id: "orange", label: "Oranges" },
      { id: "peach", label: "Peaches" },
      { id: "pear", label: "Pears" },
    ],
  },
  {
    id: "tropical-fruit",
    label: "Tropical Fruit",
    note: "Coconuts grow on palm trees planted in beach sand or laid-down sand paths. They sell for 250 Bells each.",
    items: [{ id: "coconut", label: "Coconuts" }],
  },
  {
    id: "crops",
    label: "Vegetables & Crops",
    note: "The six crop types are carrots, potatoes, tomatoes, wheat, sugarcane, and pumpkins. Carrots grow from Carrot starts, potatoes from Seed potatoes, tomatoes from Tomato starts, and the rest from their matching starts. Find starts from Leif, Harv's Island, or Kapp'n's boat tours; pumpkins are also sold at Nook's Cranny in October. Wheat makes Flour and Whole-Wheat Flour, while sugarcane makes Sugar and Brown Sugar. Pumpkins have four colors; replanting a harvested color guarantees that color.",
    items: [
      { id: "carrot", label: "Carrots" },
      { id: "potato", label: "Potatoes" },
      { id: "tomato", label: "Tomatoes" },
      { id: "wheat", label: "Wheat" },
      { id: "sugarcane", label: "Sugarcane" },
      { id: "pumpkin-orange", label: "Pumpkins · Orange" },
      { id: "pumpkin-yellow", label: "Pumpkins · Yellow" },
      { id: "pumpkin-green", label: "Pumpkins · Green" },
      { id: "pumpkin-white", label: "Pumpkins · White" },
    ],
  },
  {
    id: "forageables",
    label: "Other Forageables",
    note: "Bamboo shoots grow into bamboo trees that produce new shoots in spring. Five mushroom varieties spawn around trees in autumn. Buy turnips from Daisy Mae on Sunday mornings to play the Stalk Market; they can also be used in recipes.",
    items: [
      { id: "bamboo-shoot", label: "Bamboo Shoots" },
      { id: "mushroom-round", label: "Round Mushrooms" },
      { id: "mushroom-flat", label: "Flat Mushrooms" },
      { id: "mushroom-skinny", label: "Skinny Mushrooms" },
      { id: "mushroom-elegant", label: "Elegant Mushrooms" },
      { id: "mushroom-rare", label: "Rare Mushrooms" },
      { id: "turnip", label: "Turnips" },
    ],
  },
] as const;

export type ProduceId =
  (typeof produceGroups)[number]["items"][number]["id"];

export interface ProduceTracker {
  nativeFruit: NativeFruit | null;
  collected: ProduceId[];
}

export const defaultProduceTracker: ProduceTracker = {
  nativeFruit: null,
  collected: [],
};

const produceIds = produceGroups.flatMap((group) =>
  group.items.map((item) => item.id),
);

export const produceItemCount = produceIds.length;

export function isNativeFruit(value: unknown): value is NativeFruit {
  return nativeFruitOptions.some((fruit) => fruit.id === value);
}

export function isFruitTreeType(value: unknown): value is FruitTreeType {
  return fruitTreeOptions.some((option) => option.id === value);
}

export function isProduceId(value: unknown): value is ProduceId {
  return produceIds.some((id) => id === value);
}
