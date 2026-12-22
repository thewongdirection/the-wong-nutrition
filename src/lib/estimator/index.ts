import type { Env } from "@/lib/shared/env";
import { ClaudeEstimator, DEFAULT_MODEL } from "./claude";
import { MockEstimator } from "./mock";
import type { Estimator } from "./types";

export type { Estimator } from "./types";
export { EstimatorError } from "./types";


/** True when photo estimates call a paid model rather than returning sample data. */
export function usesRealModel(env: Env = process.env): boolean {
  return Boolean(env.ANTHROPIC_API_KEY?.trim());
}

export function getEstimator(env: Env = process.env): Estimator {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return new MockEstimator();
  return new ClaudeEstimator(apiKey, {
    model: env.NUTRITION_MODEL?.trim() || DEFAULT_MODEL,
    region: env.MEAL_REGION?.trim() || undefined,
  });
}
