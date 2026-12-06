import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Landmark, Save } from "lucide-react";
import { useCommunityCenterChecklist } from "../Store/useCommunityCenterChecklist";
import {
  mustNotMissGroups,
  seasonalGroups,
  seasons,
  winterForage,
  yearRoundGroups,
} from "../Types/CommunityCenter";
import type { CommunityCenterGroup as Group, Season } from "../Types/CommunityCenter";
import "./IslandLorePage.css";
import "./CommunityCenterPage.css";

export default function CommunityCenterPage() {
  const { checked, storageError, updateItems } = useCommunityCenterChecklist();
  const [season, setSeason] = useState<Season | null>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pageRef.current) pageRef.current.scrollTop = 0;
  }, [season]);

  const renderGroups = (groups: Group[]) => groups.map((group) => (
    <section className="community-group" key={group.title}>
      <h3>{group.title}</h3>
      {group.note && <p>{group.note}</p>}
      <ul className="community-list">
        {group.items.map(({ id, label }) => (
          <li key={id}>
            <label>
              <input
                type="checkbox"
                checked={checked?.includes(id) ?? false}
                disabled={!checked}
                onChange={(event) => updateItems([id], event.target.checked)}
              />
              <span>{label}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  ));

  return (
    <div className="island-lore-page" ref={pageRef}>
      <div className="island-lore-content community-content">
        <header className="lore-hero">
          <div className="lore-hero-copy">
            <span className="lore-eyebrow"><Landmark size={15} /> COMMUNITY CENTER</span>
            <h1>{season ? `${season} Checklist` : "Community Center"}</h1>
            <p>{season
              ? "Keep track of seasonal bundle items. Items shared with other lists stay in sync."
              : "Plan your bundles, seasonal checklists, and important goals."}</p>
          </div>
          <div className={`lore-save-status${storageError ? " lore-save-status-error" : ""}`} role="status">
            <Save size={14} aria-hidden="true" />
            <span>{storageError ? "Storage needs attention" : "Saved on this device"}</span>
          </div>
        </header>
        {storageError && (
          <p className="lore-storage-error" role="alert">
            {checked ? storageError : `The community center checklist could not be opened: ${storageError}`}
          </p>
        )}

        {season ? (
          <>
            <button type="button" className="lore-back-button community-back" onClick={() => setSeason(null)}>
              <ArrowLeft size={15} aria-hidden="true" /> Community Center
            </button>
            <div className="lore-card community-season-card">
              <p className="community-intro">Standard bundles. Some fish require specific weather or times; optional bundle choices are noted.</p>
              {renderGroups(seasonalGroups[season])}
            </div>
          </>
        ) : (
          <>
            <nav className="community-season-links" aria-label="Seasonal checklists">
              {seasons.map((name) => (
                <button key={name} type="button" className="lore-category-card" onClick={() => setSeason(name)}>
                  <span className="lore-category-icon"><CalendarDays size={19} aria-hidden="true" /></span>
                  <span className="lore-category-copy"><strong>{name} Checklist</strong><span>Open seasonal checklist</span></span>
                  <ArrowRight className="lore-category-arrow" size={16} aria-hidden="true" />
                </button>
              ))}
            </nav>
            <div className="community-columns">
              <section className="lore-card">
                <div className="lore-card-heading"><div><h2>Year-Round Goals</h2><p>Bundle items to work on throughout the year.</p></div></div>
                {renderGroups(yearRoundGroups)}
              </section>
              <section className="lore-card">
                <div className="lore-card-heading"><div><h2>Must Not Miss</h2><p>Remember these seasonal priorities.</p></div></div>
                {renderGroups(mustNotMissGroups)}
                <section className="community-group">
                  <h3>Winter</h3>
                  <ul className="community-list">
                    <li><label>
                      <input
                        type="checkbox"
                        checked={winterForage.every(({ id }) => checked?.includes(id))}
                        disabled={!checked}
                        onChange={(event) => updateItems(winterForage.map(({ id }) => id), event.target.checked)}
                      />
                      <span>Winter Foraging Set</span>
                    </label></li>
                  </ul>
                </section>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
