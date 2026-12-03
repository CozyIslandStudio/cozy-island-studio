import type { ChangeEvent } from "react";
import {
  defaultProduceTracker,
  isNativeFruit,
  nativeFruitOptions,
  produceGroups,
  produceItemCount,
} from "../Types/ProduceCatalog";
import type { NativeFruit, ProduceId, ProduceTracker as ProduceTrackerState } from "../Types/ProduceCatalog";

interface ProduceTrackerProps {
  tracker: ProduceTrackerState;
  onChange: (tracker: ProduceTrackerState) => void;
}

export default function ProduceTracker({
  tracker,
  onChange,
}: ProduceTrackerProps) {
  const collected = new Set(tracker.collected);

  const setNativeFruit = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.currentTarget.value;
    const nativeFruit: NativeFruit | null =
      value === "" ? null : isNativeFruit(value) ? value : null;

    onChange({
      nativeFruit,
      collected:
        nativeFruit === null
          ? tracker.collected
          : [...new Set([...tracker.collected, nativeFruit])],
    });
  };

  const toggleCollected = (id: ProduceId, isCollected: boolean) => {
    onChange({
      ...tracker,
      collected: isCollected
        ? [...new Set([...tracker.collected, id])]
        : tracker.collected.filter((item) => item !== id),
    });
  };

  return (
    <details className="produce-tracker">
      <summary className="produce-tracker-summary">
        <span className="produce-tracker-heading">
          <strong>Produce tracker</strong>
          <small>
            {collected.size}/{produceItemCount} collected
          </small>
        </span>
        <progress
          aria-label="Produce collection progress"
          value={collected.size}
          max={produceItemCount}
        />
      </summary>
      <div className="produce-tracker-content">
        <label className="native-fruit-field">
          <span>Native island fruit</span>
          <select
            aria-label="Native island fruit"
            value={tracker.nativeFruit ?? ""}
            onChange={setNativeFruit}
          >
            <option value="">Choose your native fruit</option>
            {nativeFruitOptions.map((fruit) => (
              <option key={fruit.id} value={fruit.id}>
                {fruit.label}
              </option>
            ))}
          </select>
        </label>
        <p className="produce-tracker-note">
          {tracker.nativeFruit
            ? "Native orchard fruit sells for 100 Bells each; non-native orchard fruit sells for 500."
            : "Your island starts with one native fruit. Select it to mark it collected."}
        </p>
        {produceGroups.map((group) => (
          <details className="produce-group" key={group.id}>
            <summary>
              <span>{group.label}</span>
              <small>
                {
                  group.items.filter((item) => collected.has(item.id)).length
                }
                /{group.items.length}
              </small>
            </summary>
            <p>{group.note}</p>
            <div className="produce-items">
              {group.items.map((item) => {
                const isNative = item.id === tracker.nativeFruit;
                return (
                  <label className="produce-item" key={item.id}>
                    <input
                      type="checkbox"
                      checked={collected.has(item.id)}
                      disabled={isNative}
                      onChange={(event) =>
                        toggleCollected(item.id, event.currentTarget.checked)
                      }
                    />
                    <span>{item.label}</span>
                    {isNative && <small>Native</small>}
                  </label>
                );
              })}
            </div>
          </details>
        ))}
        <button
          type="button"
          className="produce-reset-button"
          disabled={
            tracker.nativeFruit === defaultProduceTracker.nativeFruit &&
            tracker.collected.length === 0
          }
          onClick={() => onChange({ ...defaultProduceTracker, collected: [] })}
        >
          Clear produce tracker
        </button>
      </div>
    </details>
  );
}
