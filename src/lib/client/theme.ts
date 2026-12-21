import type { Theme } from "@/lib/store/settingsStore";

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
