import { useState } from "react";
import type { FormEvent } from "react";
import { BookOpen, Plus, Save, Trash2 } from "lucide-react";
import {
  readFarmHandbook,
  saveFarmHandbook,
} from "../Store/farmHandbookStorage";
import type { FarmHandbook } from "../Store/farmHandbookStorage";
import "./IslandLorePage.css";
import "./FarmHandbookPage.css";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Device storage is unavailable.";
}

export default function FarmHandbookPage() {
  const [initialState] = useState(() => {
    try {
      return { handbook: readFarmHandbook(), error: null };
    } catch (error) {
      return { handbook: null, error: getErrorMessage(error) };
    }
  });
  const [handbook, setHandbook] = useState(initialState.handbook);
  const [storageError, setStorageError] = useState(initialState.error);
  const [newTask, setNewTask] = useState("");

  const updateHandbook = (next: FarmHandbook) => {
    setHandbook(next);
    try {
      saveFarmHandbook(next);
      setStorageError(null);
    } catch (error) {
      setStorageError(`Changes could not be saved: ${getErrorMessage(error)}`);
    }
  };

  const addTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = newTask.trim();
    if (!handbook || !text) return;
    updateHandbook({
      ...handbook,
      tasks: [...handbook.tasks, { id: crypto.randomUUID(), text, completed: false }],
    });
    setNewTask("");
  };

  return (
    <div className="island-lore-page">
      <div className="island-lore-content farm-handbook-content">
        <header className="lore-hero">
          <div className="lore-hero-copy">
            <span className="lore-eyebrow"><BookOpen size={15} /> FARM HANDBOOK</span>
            <h1>Farm handbook</h1>
            <p>Keep track of your farm, your progress, and the plans growing along the way.</p>
          </div>
          <div className={`lore-save-status${storageError ? " lore-save-status-error" : ""}`} role="status">
            <Save size={14} />
            <span>{storageError ? "Storage needs attention" : "Saved on this device"}</span>
          </div>
        </header>

        {storageError && (
          <p className="lore-storage-error" role="alert">
            {handbook ? storageError : `The farm handbook could not be opened: ${storageError}`}
          </p>
        )}

        {handbook && (
          <>
            <section className="lore-card farm-handbook-card">
              <div className="lore-card-heading">
                <span className="lore-section-number">01</span>
                <div><h2>Farm details</h2><p>A little snapshot of life on your farm.</p></div>
              </div>
              <div className="lore-form-grid">
                <label className="lore-field">
                  <span>Farm Name</span>
                  <input value={handbook.farmName} onChange={(event) => updateHandbook({ ...handbook, farmName: event.target.value })} placeholder="Name your farm" />
                </label>
                <label className="lore-field">
                  <span>Farm Type</span>
                  <input value={handbook.farmType} onChange={(event) => updateHandbook({ ...handbook, farmType: event.target.value })} placeholder="Your farm's layout or type" />
                </label>
                <label className="lore-field">
                  <span>Current Year</span>
                  <input value={handbook.currentYear} onChange={(event) => updateHandbook({ ...handbook, currentYear: event.target.value })} placeholder="e.g. Year 1" />
                </label>
                <label className="lore-field">
                  <span>Current Season</span>
                  <input value={handbook.currentSeason} onChange={(event) => updateHandbook({ ...handbook, currentSeason: event.target.value })} placeholder="e.g. Spring" />
                </label>
                <label className="lore-field farm-handbook-wide">
                  <span>Community Center Progress</span>
                  <textarea rows={3} value={handbook.communityCenterProgress} onChange={(event) => updateHandbook({ ...handbook, communityCenterProgress: event.target.value })} placeholder="Record your progress and goals" />
                </label>
                <label className="lore-field farm-handbook-wide">
                  <span>Recent Notes</span>
                  <textarea rows={4} value={handbook.recentNotes} onChange={(event) => updateHandbook({ ...handbook, recentNotes: event.target.value })} placeholder="Jot down recent moments and reminders" />
                </label>
              </div>
            </section>

            <section className="lore-card farm-handbook-card">
              <div className="lore-card-heading">
                <span className="lore-section-number">02</span>
                <div><h2>Farm Tasks</h2><p>Add, edit, and check off your to-do list.</p></div>
              </div>
              {handbook.tasks.length > 0 && (
                <ul className="farm-task-list">
                  {handbook.tasks.map((task, index) => (
                    <li className="farm-task-row" key={task.id}>
                      <input
                        type="checkbox"
                        aria-label={`Complete task ${index + 1}: ${task.text || "Untitled task"}`}
                        checked={task.completed}
                        onChange={(event) => updateHandbook({
                          ...handbook,
                          tasks: handbook.tasks.map((item) => item.id === task.id ? { ...item, completed: event.target.checked } : item),
                        })}
                      />
                      <input
                        className="farm-task-text"
                        aria-label={`Task ${index + 1}`}
                        value={task.text}
                        onChange={(event) => updateHandbook({
                          ...handbook,
                          tasks: handbook.tasks.map((item) => item.id === task.id ? { ...item, text: event.target.value } : item),
                        })}
                      />
                      <button
                        type="button"
                        className="farm-task-remove"
                        aria-label={`Remove task ${index + 1}: ${task.text || "Untitled task"}`}
                        onClick={() => updateHandbook({ ...handbook, tasks: handbook.tasks.filter((item) => item.id !== task.id) })}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form className="farm-task-add" onSubmit={addTask}>
                <label className="lore-field">
                  <span>New task</span>
                  <input value={newTask} onChange={(event) => setNewTask(event.target.value)} placeholder="What would you like to do?" />
                </label>
                <button type="submit" className="farm-task-add-button" disabled={!newTask.trim()}>
                  <Plus size={16} aria-hidden="true" /> Add task
                </button>
              </form>
            </section>
          </>
        )}

        <nav className="farm-handbook-links" aria-label="More farm pages">
          <button type="button" className="lore-category-card" disabled>
            <span className="lore-category-copy"><strong>Villagers Page</strong><span>Coming soon</span></span>
          </button>
          <button type="button" className="lore-category-card" disabled>
            <span className="lore-category-copy"><strong>Community Center</strong><span>Coming soon</span></span>
          </button>
        </nav>
      </div>
    </div>
  );
}
