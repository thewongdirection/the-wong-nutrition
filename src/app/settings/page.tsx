"use client";

import { useEffect, useState } from "react";
import { HealthSettings } from "@/components/HealthSettings";
import { loadSettings, mealStore, settingsStore, STORAGE_ERROR } from "@/lib/client/stores";
import { applyTheme } from "@/lib/client/theme";
import { mealsToCsv } from "@/lib/export/csv";
import { NUTRIENT_KEYS, type NutrientKey } from "@/lib/nutrition/types";
import { DEFAULT_SETTINGS, THEMES, type Settings, type Theme } from "@/lib/store/settingsStore";

const TARGET_LABELS: Record<NutrientKey, string> = {
  kcal: "Calories (kcal)",
  protein: "Protein (g)",
  carbs: "Carbs (g)",
  fat: "Fat (g)",
};

/** Byte-order mark, so spreadsheet apps read dish names with accents correctly. */
const UTF8_BOM = "\uFEFF";

function downloadCsv(): void {
  const blob = new Blob([UTF8_BOM, mealsToCsv(mealStore().list())], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "meals.csv";
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers cancel the download if the URL is revoked in the same tick.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mealsDeleted, setMealsDeleted] = useState(false);

  useEffect(() => {
    setSettings(loadSettings());
  }, []);

  if (!settings) return null;

  const update = (next: Settings) => {
    setSettings(next);
    try {
      settingsStore().save(next);
      setError(null);
    } catch {
      setError(STORAGE_ERROR);
    }
  };

  const setTarget = (key: NutrientKey, raw: string) => {
    const value = Number(raw);
    update({ ...settings, targets: { ...settings.targets, [key]: value > 0 ? value : null } });
  };

  const setTheme = (theme: Theme) => {
    update({ ...settings, theme });
    applyTheme(theme);
  };

  const resetSettings = () => {
    update(structuredClone(DEFAULT_SETTINGS));
    applyTheme(DEFAULT_SETTINGS.theme);
  };

  const deleteAll = () => {
    setMealsDeleted(false);
    if (!window.confirm("Delete every logged meal on this device? This cannot be undone.")) return;
    try {
      mealStore().clear();
      setError(null);
      setMealsDeleted(true);
    } catch {
      setError(STORAGE_ERROR);
    }
  };

  return (
    <div className="stack">
      <h1>Settings</h1>
      {error ? (
        <p className="banner error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="card form">
        <h2>Daily targets</h2>
        <p className="muted small">Optional. Leave a field empty to track without a target.</p>
        <div className="grid-2">
          {NUTRIENT_KEYS.map((key) => (
            <label className="field" key={key}>
              <span>{TARGET_LABELS[key]}</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={settings.targets[key] ?? ""}
                onChange={(event) => setTarget(key, event.target.value)}
              />
            </label>
          ))}
        </div>
      </section>

      <HealthSettings />

      <section className="card form">
        <h2>Appearance</h2>
        <div className="chips" role="group" aria-label="Theme">
          {THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              className="chip wide"
              aria-pressed={settings.theme === theme}
              onClick={() => setTheme(theme)}
            >
              {theme[0]?.toUpperCase()}
              {theme.slice(1)}
            </button>
          ))}
        </div>
      </section>

      <section className="card form">
        <h2>Access code</h2>
        <p className="muted small">Only needed when the server is set up to ask for one.</p>
        <input
          type="password"
          autoComplete="off"
          aria-label="Access code"
          value={settings.accessCode}
          onChange={(event) => update({ ...settings, accessCode: event.target.value })}
          maxLength={200}
        />
      </section>

      <section className="card form">
        <h2>Your data</h2>
        <p className="muted small">Meals are stored on this device only. Photos are not kept.</p>
        <div className="row">
          <button type="button" className="button ghost" onClick={downloadCsv}>
            Export CSV
          </button>
          <button type="button" className="button ghost danger" onClick={deleteAll}>
            Delete all meals
          </button>
        </div>
        {mealsDeleted ? (
          <p className="muted small" role="status">
            All meals on this device were deleted.
          </p>
        ) : null}
        <button type="button" className="link" onClick={resetSettings}>
          Reset settings
        </button>
      </section>
    </div>
  );
}
