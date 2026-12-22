import { z } from "zod";
import { targetsSchema } from "@/lib/nutrition/schema";
import type { Targets } from "@/lib/nutrition/types";
import { readJson, type KeyValueStore } from "./keyValue";

const KEY = "twn.settings.v1";

export const THEMES = ["dark", "light", "system"] as const;
export type Theme = (typeof THEMES)[number];

export interface Settings {
  targets: Targets;
  theme: Theme;
  /** Sent with requests when the server asks for an access code. */
  accessCode: string;
}

export const DEFAULT_SETTINGS: Settings = {
  targets: { kcal: null, protein: null, carbs: null, fat: null },
  theme: "dark",
  accessCode: "",
};

const settingsSchema = z.object({
  targets: targetsSchema,
  theme: z.enum(THEMES),
  accessCode: z.string().max(200),
});

export class SettingsStore {
  constructor(private readonly store: KeyValueStore) {}

  load(): Settings {
    const parsed = settingsSchema.safeParse(readJson(this.store, KEY));
    return parsed.success ? parsed.data : structuredClone(DEFAULT_SETTINGS);
  }

  save(settings: Settings): void {
    this.store.setItem(KEY, JSON.stringify(settings));
  }
}
