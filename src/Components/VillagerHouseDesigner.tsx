import type {
  DoorDecoration,
  DoorStyle,
  HouseColor,
  HouseRemodelingProgress,
  RoofMaterial,
  SidingMaterial,
  VillagerHouseDesign,
  VillagerHouseShape,
} from "../Types/VillagerHouseCatalog";
import {
  doorDecorations,
  doorStyles,
  houseColors,
  roofMaterials,
  sidingMaterials,
  villagerHouseShapes,
} from "../Types/VillagerHouseCatalog";

interface HouseOption<Id extends string> {
  id: Id;
  label: string;
}

interface DesignSelectProps<Id extends string> {
  label: string;
  value: Id;
  options: readonly HouseOption<Id>[];
  onChange: (value: Id) => void;
}

function DesignSelect<Id extends string>({
  label,
  value,
  options,
  onChange,
}: DesignSelectProps<Id>) {
  return (
    <label className="house-design-field">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => {
          const option = options.find((item) => item.id === event.target.value);
          if (option) onChange(option.id);
        }}
      >
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

interface VillagerHouseDesignerProps {
  progress: HouseRemodelingProgress;
  design: VillagerHouseDesign;
  canApplyToSelectedHome: boolean;
  onProgressChange: (progress: HouseRemodelingProgress) => void;
  onDesignChange: (design: VillagerHouseDesign) => void;
  onApplyToSelectedHome: () => void;
}

const interiorNotes: {
  field:
    | "interiorFurniture"
    | "interiorWallpaper"
    | "interiorFlooring"
    | "interiorLighting"
    | "interiorSoundscape";
  label: string;
  placeholder: string;
}[] = [
  {
    field: "interiorFurniture",
    label: "Furniture",
    placeholder: "Furniture from your catalog",
  },
  {
    field: "interiorWallpaper",
    label: "Wallpaper",
    placeholder: "Wallpaper or room theme",
  },
  {
    field: "interiorFlooring",
    label: "Flooring",
    placeholder: "Flooring plan",
  },
  {
    field: "interiorLighting",
    label: "Lighting",
    placeholder: "Lighting plan",
  },
  {
    field: "interiorSoundscape",
    label: "Soundscape",
    placeholder: "Music or soundscape",
  },
];

export default function VillagerHouseDesigner({
  progress,
  design,
  canApplyToSelectedHome,
  onProgressChange,
  onDesignChange,
  onApplyToSelectedHome,
}: VillagerHouseDesignerProps) {
  const isRemodelingUnlocked =
    progress.ownsHappyHomeParadise &&
    progress.vacationHomesCompleted >= 30 &&
    progress.resortFacilitiesUnlocked;

  const updateDesign = <Key extends keyof VillagerHouseDesign>(
    key: Key,
    value: VillagerHouseDesign[Key],
  ) => {
    onDesignChange({ ...design, [key]: value });
  };

  return (
    <section className="terrain-brush-panel house-designer">
      <span className="eyebrow">VILLAGER HOUSE OPTIONS</span>
      <label className="house-progress-check">
        <input
          type="checkbox"
          checked={progress.ownsHappyHomeParadise}
          onChange={(event) =>
            onProgressChange({
              ...progress,
              ownsHappyHomeParadise: event.target.checked,
            })
          }
        />
        <span>Happy Home Paradise owned</span>
      </label>
      <label className="house-progress-number">
        <span>Vacation homes completed</span>
        <input
          type="number"
          min={0}
          max={30}
          step={1}
          value={progress.vacationHomesCompleted}
          onChange={(event) => {
            const count = Number.parseInt(event.target.value, 10);
            onProgressChange({
              ...progress,
              vacationHomesCompleted: Number.isFinite(count)
                ? Math.max(0, Math.min(30, count))
                : 0,
            });
          }}
        />
      </label>
      <label className="house-progress-check">
        <input
          type="checkbox"
          checked={progress.resortFacilitiesUnlocked}
          onChange={(event) =>
            onProgressChange({
              ...progress,
              resortFacilitiesUnlocked: event.target.checked,
            })
          }
        />
        <span>Resort facilities unlocked</span>
      </label>
      <p className="house-progress-hint">
        Remodeling requires Happy Home Paradise, 30 vacation homes, and the
        resort facilities.
      </p>

      {isRemodelingUnlocked ? (
        <>
          <div className="house-design-section">
            <span className="eyebrow">EXTERIOR</span>
            <div className="house-design-grid">
              <DesignSelect<VillagerHouseShape>
                label="House shape"
                value={design.shape}
                options={villagerHouseShapes}
                onChange={(value) => updateDesign("shape", value)}
              />
              <DesignSelect<SidingMaterial>
                label="Siding"
                value={design.sidingMaterial}
                options={sidingMaterials}
                onChange={(value) => updateDesign("sidingMaterial", value)}
              />
              <DesignSelect<HouseColor>
                label="Siding color"
                value={design.sidingColor}
                options={houseColors}
                onChange={(value) => updateDesign("sidingColor", value)}
              />
              <DesignSelect<RoofMaterial>
                label="Roof"
                value={design.roofMaterial}
                options={roofMaterials}
                onChange={(value) => updateDesign("roofMaterial", value)}
              />
              <DesignSelect<HouseColor>
                label="Roof color"
                value={design.roofColor}
                options={houseColors}
                onChange={(value) => updateDesign("roofColor", value)}
              />
              <DesignSelect<DoorStyle>
                label="Door"
                value={design.doorStyle}
                options={doorStyles}
                onChange={(value) => updateDesign("doorStyle", value)}
              />
              <DesignSelect<HouseColor>
                label="Door color"
                value={design.doorColor}
                options={houseColors}
                onChange={(value) => updateDesign("doorColor", value)}
              />
              <DesignSelect<DoorDecoration>
                label="Door decoration"
                value={design.doorDecoration}
                options={doorDecorations}
                onChange={(value) => updateDesign("doorDecoration", value)}
              />
            </div>
          </div>

          <div className="house-design-section">
            <span className="eyebrow">INTERIOR PLAN NOTES</span>
            <p className="house-progress-hint">
              Plan catalog items for the villager's single-room home.
            </p>
            <div className="house-interior-fields">
              {interiorNotes.map(({ field, label, placeholder }) => (
                <label key={field} className="house-design-field">
                  <span>{label}</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={design[field]}
                    placeholder={placeholder}
                    onChange={(event) =>
                      updateDesign(field, event.target.value)
                    }
                  />
                </label>
              ))}
            </div>
          </div>

          {canApplyToSelectedHome && (
            <button
              type="button"
              className="apply-house-design-button"
              onClick={onApplyToSelectedHome}
            >
              Apply to selected home
            </button>
          )}
        </>
      ) : (
        <>
          <p className="house-remodeling-locked">
            Without the HHP unlock, house exteriors stay villager-specific. You
            can still plan furniture gifts and door wreaths.
          </p>
          <div className="house-interior-fields">
            <label className="house-design-field">
              <span>Furniture gift plan</span>
              <input
                type="text"
                maxLength={100}
                value={design.interiorFurniture}
                placeholder="Furniture to gift"
                onChange={(event) =>
                  updateDesign("interiorFurniture", event.target.value)
                }
              />
            </label>
            <DesignSelect<DoorDecoration>
              label="Door decoration"
              value={design.doorDecoration}
              options={doorDecorations.filter(
                (option) => option.id === "none" || option.id === "wreath",
              )}
              onChange={(value) => updateDesign("doorDecoration", value)}
            />
          </div>
          {canApplyToSelectedHome && (
            <button
              type="button"
              className="apply-house-design-button"
              onClick={onApplyToSelectedHome}
            >
              Apply gift notes to selected home
            </button>
          )}
        </>
      )}
    </section>
  );
}
