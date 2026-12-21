import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { modelEstimateSchema, type EstimateRequest } from "@/lib/nutrition/schema";
import type { MealEstimate } from "@/lib/nutrition/types";
import { buildSystemPrompt, buildUserText } from "./prompt";
import { EstimatorError, type Estimator } from "./types";

export const DEFAULT_MODEL = "claude-opus-5-5";

/** Models that can hand a declined request to a fallback model inside the same call. */
const FALLBACK_CAPABLE = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-fable-5-1",
]);
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Kept below the route's 60 s limit so a slow call fails with a readable error. */
const TIMEOUT_MS = 50_000;

export interface ClaudeEstimatorOptions {
  model?: string;
  /** Where the meals are eaten, used to name local dishes correctly. */
  region?: string;
}

export class ClaudeEstimator implements Estimator {
  private readonly client: Anthropic;
  private readonly model: string;
  private readonly systemPrompt: string;

  constructor(apiKey: string, options: ClaudeEstimatorOptions = {}) {
    this.client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 0 });
    this.model = options.model ?? DEFAULT_MODEL;
    this.systemPrompt = buildSystemPrompt(options.region);
  }

  async estimate(request: EstimateRequest): Promise<MealEstimate> {
    const response = await this.callModel(request);

    if (response.stop_reason === "refusal") {
      throw new EstimatorError("The model declined to analyse this photo.", 422);
    }
    if (!response.parsed_output) {
      throw new EstimatorError("The model's answer could not be read. Try again.", 502);
    }
    return { ...response.parsed_output, demo: false };
  }

  private async callModel(request: EstimateRequest) {
    try {
      return await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 16000,
        ...(FALLBACK_CAPABLE.has(this.model)
          ? { betas: [FALLBACK_BETA], fallbacks: "default" as const }
          : {}),
        system: this.systemPrompt,
        output_config: { format: zodOutputFormat(modelEstimateSchema) },
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: request.mediaType, data: request.image },
              },
              { type: "text", text: buildUserText(request) },
            ],
          },
        ],
      });
    } catch (error) {
      // Log the kind of failure only: never the request, the key or the photo.
      console.error("estimate failed:", error instanceof Error ? error.name : "unknown error");
      throw toEstimatorError(error);
    }
  }
}

/** Maps SDK failures to messages that are safe to show and never include the key. */
function toEstimatorError(error: unknown): EstimatorError {
  if (error instanceof Anthropic.AuthenticationError) {
    return new EstimatorError("The server's model key was rejected.", 502);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new EstimatorError("The model is busy. Try again in a minute.", 503);
  }
  if (error instanceof Anthropic.BadRequestError) {
    return new EstimatorError("The model could not read this photo.", 422);
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new EstimatorError("The model took too long. Try again.", 504);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new EstimatorError("Could not reach the model. Check the connection.", 503);
  }
  if (error instanceof Anthropic.APIError) {
    return new EstimatorError("The model returned an error. Try again.", 502);
  }
  return new EstimatorError("Something went wrong while estimating.", 500);
}
