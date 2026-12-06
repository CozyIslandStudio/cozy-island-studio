export type CommunityCenterItem = { id: string; label: string };
export type CommunityCenterGroup = { title: string; note?: string; items: CommunityCenterItem[] };
export type Season = "Spring" | "Summer" | "Fall" | "Winter";

export const item = (id: string, label: string): CommunityCenterItem => ({ id, label });
export const winterForage = [
  item("winter-root", "Winter Root"),
  item("crystal-fruit", "Crystal Fruit"),
  item("snow-yam", "Snow Yam"),
  item("crocus", "Crocus"),
];

export const seasonalGroups: Record<Season, CommunityCenterGroup[]> = {
  Spring: [
    { title: "Spring Foraging Bundle", items: [
      item("wild-horseradish", "Wild Horseradish"), item("daffodil", "Daffodil"),
      item("leek", "Leek"), item("dandelion", "Dandelion"),
    ] },
    { title: "Spring Crops Bundle", items: [
      item("parsnip", "Parsnip"), item("green-bean", "Green Bean"),
      item("cauliflower", "Cauliflower"), item("potato", "Potato"),
    ] },
    { title: "Seasonal priorities", note: "The Quality Crops Bundle needs any 3 of 4 gold-quality crops. Morel and fruit are optional bundle choices.", items: [
      item("gold-parsnips", "5 Gold Parsnips"), item("morel", "Morel"),
      item("apricot", "Apricot"), item("cherry", "Cherry"),
    ] },
    { title: "Seasonal fish", items: [
      item("sunfish", "Sunfish"), item("catfish", "Catfish"), item("shad", "Shad"),
      item("sardine", "Sardine"), item("eel", "Eel"),
    ] },
  ],
  Summer: [
    { title: "Summer Foraging Bundle", items: [
      item("grape", "Grape"), item("spice-berry", "Spice Berry"), item("sweet-pea", "Sweet Pea"),
    ] },
    { title: "Summer Crops Bundle", items: [
      item("tomato", "Tomato"), item("hot-pepper", "Hot Pepper"),
      item("blueberry", "Blueberry"), item("melon", "Melon"),
    ] },
    { title: "Seasonal priorities", note: "The Quality Crops Bundle needs any 3 of 4 gold-quality crops. Fruit is optional for the Artisan Bundle.", items: [
      item("gold-melons", "5 Gold Melons"), item("gold-corn", "5 Gold Corn"),
      item("poppy", "Poppy"), item("fiddlehead-fern", "Fiddlehead Fern"),
      item("red-cabbage", "Red Cabbage"), item("sunflower", "Sunflower"),
      item("wheat", "10 Wheat"), item("orange", "Orange"), item("peach", "Peach"),
    ] },
    { title: "Seasonal fish", items: [
      item("sunfish", "Sunfish"), item("shad", "Shad"), item("pufferfish", "Pufferfish"),
      item("sturgeon", "Sturgeon"), item("tuna", "Tuna"),
      item("red-snapper", "Red Snapper"), item("tilapia", "Tilapia"),
    ] },
  ],
  Fall: [
    { title: "Fall Foraging Bundle", items: [
      item("common-mushroom", "Common Mushroom"), item("wild-plum", "Wild Plum"),
      item("hazelnut", "Hazelnut"), item("blackberry", "Blackberry"),
    ] },
    { title: "Fall Crops Bundle", items: [
      item("corn", "Corn"), item("eggplant", "Eggplant"),
      item("pumpkin", "Pumpkin"), item("yam", "Yam"),
    ] },
    { title: "Seasonal priorities", note: "The Quality Crops Bundle needs any 3 of 4 gold-quality crops. Pomegranate is an optional Artisan Bundle choice.", items: [
      item("gold-pumpkins", "5 Gold Pumpkins"), item("gold-corn", "5 Gold Corn"),
      item("apples", "3 Apples"), item("pomegranate", "Pomegranate"),
      item("wheat", "10 Wheat"), item("sunflower", "Sunflower"),
      item("red-mushroom", "Red Mushroom"), item("purple-mushroom", "Purple Mushroom"),
    ] },
    { title: "Seasonal fish", items: [
      item("catfish", "Catfish"), item("shad", "Shad"), item("tiger-trout", "Tiger Trout"),
      item("walleye", "Walleye"), item("red-snapper", "Red Snapper"),
      item("tilapia", "Tilapia"), item("sardine", "Sardine"), item("eel", "Eel"),
    ] },
  ],
  Winter: [
    { title: "Winter Foraging Bundle", items: winterForage },
    { title: "Seasonal priorities", items: [item("nautilus-shell", "Nautilus Shell")] },
    { title: "Seasonal fish", items: [
      item("sturgeon", "Sturgeon"), item("tuna", "Tuna"),
      item("tiger-trout", "Tiger Trout"), item("sardine", "Sardine"),
    ] },
  ],
};

export const seasons: Season[] = ["Spring", "Summer", "Fall", "Winter"];

export const yearRoundGroups: CommunityCenterGroup[] = [
  { title: "Pantry: Animal Bundle", items: [
    item("large-white-egg", "Large White Egg"), item("large-brown-egg", "Large Brown Egg"),
    item("large-milk", "Large Milk"), item("large-goat-milk", "Large Goat Milk"),
    item("wool", "Wool"), item("duck-egg", "Duck Egg"),
  ], note: "Choose any 5 of 6 items." },
  { title: "Boiler Room: Blacksmith Bundle", items: [
    item("copper-bar", "Copper Bar"), item("iron-bar", "Iron Bar"), item("gold-bar", "Gold Bar"),
  ] },
  { title: "Boiler Room: Geologist Bundle", items: [
    item("quartz", "Quartz"), item("earth-crystal", "Earth Crystal"),
    item("frozen-tear", "Frozen Tear"), item("fire-quartz", "Fire Quartz"),
  ] },
  { title: "Vault", note: "Total needed: 42,500g", items: [
    item("vault-2500", "2,500g Bundle"), item("vault-5000", "5,000g Bundle"),
    item("vault-10000", "10,000g Bundle"), item("vault-25000", "25,000g Bundle"),
  ] },
];

export const mustNotMissGroups: CommunityCenterGroup[] = [
  { title: "Spring", items: [item("catfish", "Catfish"), item("gold-parsnips", "Gold Parsnips")] },
  { title: "Summer", items: [
    item("pufferfish", "Pufferfish"), item("red-snapper", "Red Snapper"), item("gold-melons", "Gold Melons"),
  ] },
  { title: "Fall", items: [
    item("walleye", "Walleye"), item("apples", "Apples"),
    item("pomegranate", "Pomegranates"), item("gold-pumpkins", "Gold Pumpkins"),
  ] },
];

const checklistItemIds = new Set([
  ...seasons.flatMap((season) => seasonalGroups[season]),
  ...yearRoundGroups,
  ...mustNotMissGroups,
].flatMap((group) => group.items.map(({ id }) => id)));

export function getCommunityCenterProgress(checked: string[]) {
  const checkedIds = new Set(checked);
  const completed = [...checklistItemIds].filter((id) => checkedIds.has(id)).length;
  const total = checklistItemIds.size;
  return { completed, total, percentage: Math.round((completed / total) * 100) };
}

export function parseSeason(value: string): Season | null {
  return seasons.find((season) => season.toLowerCase() === value.trim().toLowerCase()) ?? null;
}
