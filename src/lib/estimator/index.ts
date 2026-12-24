import type { Env } from "@/lib/shared/env";
import { ClaudeEstimator } from "./claude";
import { GeminiEstimator } from "./gemini";
import { MockEstimator } from "./mock";
import type { Estimator } from "./types";

export type { Estimator } from "./types";
export { EstimatorError } from "./types";

type Options = { model?: string; region?: string };
interface Provider {
  keyName: string;
  /** Every model id of this provider starts with this. */
  modelPrefix: string;
  create: (apiKey: string, options: Options) => Estimator;
}

/** In order of preference: Gemini is used when both keys are set and no model is named. */
const PROVIDERS: readonly Provider[] = [
  {
    keyName: "GEMINI_API_KEY",
    modelPrefix: "gemini-",
    create: (apiKey, options) => new GeminiEstimator(apiKey, options),
  },
  {
    keyName: "ANTHROPIC_API_KEY",
    modelPrefix: "claude-",
    create: (apiKey, options) => new ClaudeEstimator(apiKey, options),
  },
];

const configuredProviders = (env: Env) => PROVIDERS.filter((provider) => env[provider.keyName]?.trim());

/** True when photo estimates call a paid model rather than returning sample data. */
export function usesRealModel(env: Env = process.env): boolean {
  return configuredProviders(env).length > 0;
}

/**
 * Picks the provider that NUTRITION_MODEL belongs to, if its key is set. Otherwise
 * uses the first provider with a key, on that provider's default model.
 */
export function getEstimator(env: Env = process.env): Estimator {
  const configured = configuredProviders(env);
  const model = env.NUTRITION_MODEL?.trim();
  const named = configured.find((provider) => model?.startsWith(provider.modelPrefix));
  const provider = named ?? configured[0];
  const apiKey = provider && env[provider.keyName]?.trim();
  if (!apiKey) return new MockEstimator();
  return provider.create(apiKey, {
    model: named ? model : undefined,
    region: env.MEAL_REGION?.trim() || undefined,
  });
}
