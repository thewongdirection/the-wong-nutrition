import { z } from "zod";
import { modelEstimateSchema, type EstimateRequest } from "@/lib/nutrition/schema";
import type { MealEstimate } from "@/lib/nutrition/types";
import { buildSystemPrompt, buildUserText } from "./prompt";
import { EstimatorError, type Estimator } from "./types";

export const DEFAULT_GEMINI_MODEL = "gemini-helium";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";

/** Kept below the route's 60 s limit so a slow call fails with a readable error. */
const TIMEOUT_MS = 50_000;
/** Includes the model's thinking, so it is far above the size of the answer itself. */
const MAX_OUTPUT_TOKENS = 16_000;

/** Error codes Gemini uses when it will not answer because of the content. */
const BLOCKED_CODES = new Set([
  "safety",
  "recitation",
  "language",
  "prohibited_content",
  "spii",
  "blocklist",
  "content_blocked",
]);

const { $schema: _dialect, ...ESTIMATE_JSON_SCHEMA } = z.toJSONSchema(modelEstimateSchema);

/** The parts of an Interactions API answer that the estimate needs. */
const interactionSchema = z.object({
  status: z.string(),
  steps: z
    .array(
      z.object({
        type: z.string(),
        content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
      }),
    )
    .default([]),
});

export interface GeminiEstimatorOptions {
  model?: string;
  /** Where the meals are eaten, used to name local dishes correctly. */
  region?: string;
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export class GeminiEstimator implements Estimator {
  private readonly model: string;
  private readonly systemPrompt: string;

  constructor(
    private readonly apiKey: string,
    options: GeminiEstimatorOptions = {},
    private readonly fetcher: Fetcher = (url, init) => fetch(url, init),
  ) {
    this.model = options.model ?? DEFAULT_GEMINI_MODEL;
    this.systemPrompt = buildSystemPrompt(options.region);
  }

  async estimate(request: EstimateRequest): Promise<MealEstimate> {
    const { ok, status, body } = await this.callModel(request);

    const code = errorCodeOf(body);
    if (!ok || code) {
      // Log the kind of failure only: never the request, the key or the photo.
      console.error("estimate failed: gemini", status, code ?? "no code");
      throw toEstimatorError(status, code);
    }

    const estimate = readEstimate(body);
    if (!estimate) throw new EstimatorError("The model's answer could not be read. Try again.", 502);
    return { ...estimate, demo: false };
  }

  private async callModel(request: EstimateRequest): Promise<{ ok: boolean; status: number; body: unknown }> {
    try {
      const response = await this.fetcher(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Api-Revision": API_REVISION,
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          model: this.model,
          // Google keeps requests, photo included, unless this is turned off.
          store: false,
          system_instruction: this.systemPrompt,
          input: [
            { type: "image", data: request.image, mime_type: request.mediaType },
            { type: "text", text: buildUserText(request) },
          ],
          response_format: { type: "text", mime_type: "application/json", schema: ESTIMATE_JSON_SCHEMA },
          generation_config: { max_output_tokens: MAX_OUTPUT_TOKENS, thinking_level: "medium" },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      return { ok: response.ok, status: response.status, body: parseJson(await response.text()) };
    } catch (error) {
      const name = error instanceof Error ? error.name : "unknown error";
      console.error("estimate failed: gemini", name);
      throw name === "TimeoutError"
        ? new EstimatorError("The model took too long. Try again.", 504)
        : new EstimatorError("Could not reach the model. Check the connection.", 503);
    }
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Reads the estimate out of a completed answer, or null when it is cut off or malformed. */
function readEstimate(body: unknown) {
  const interaction = interactionSchema.safeParse(body);
  if (!interaction.success || interaction.data.status !== "completed") return null;
  const text = interaction.data.steps
    .filter((step) => step.type === "model_output")
    .flatMap((step) => step.content ?? [])
    .map((part) => (part.type === "text" ? (part.text ?? "") : ""))
    .join("");
  return modelEstimateSchema.safeParse(parseJson(text)).data ?? null;
}

const errorSchema = z.object({
  error: z.object({
    code: z.union([z.string(), z.number()]).optional(),
    details: z.array(z.object({ reason: z.string().optional() })).optional(),
  }),
});

/**
 * Names the failure, or null when the body is not an error. Gemini answers in two
 * shapes: `{error: {code: "snake_case"}}` from the model service, and a list holding
 * `{error: {code: 400, details: [{reason: "API_KEY_INVALID"}]}}` from Google's gateway.
 */
function errorCodeOf(body: unknown): string | null {
  const parsed = errorSchema.safeParse(Array.isArray(body) ? body[0] : body);
  if (!parsed.success) return null;
  const { code, details } = parsed.data.error;
  const reason = details?.find((detail) => detail.reason)?.reason;
  return reason ?? String(code ?? "unknown");
}

/** Maps API failures to messages that are safe to show and never include the key. */
function toEstimatorError(status: number, code: string | null): EstimatorError {
  if (code && BLOCKED_CODES.has(code)) {
    return new EstimatorError("The model declined to analyse this photo.", 422);
  }
  if (status === 401 || status === 403 || code === "API_KEY_INVALID") {
    return new EstimatorError("The server's model key was rejected.", 502);
  }
  if (status === 402 || code === "quota_exceeded") {
    return new EstimatorError("The model account has reached its quota or credit limit.", 503);
  }
  if (status === 429 || status === 503) {
    return new EstimatorError("The model is busy. Try again in a minute.", 503);
  }
  if (status === 404) {
    return new EstimatorError("The server's model name was not recognised. Check NUTRITION_MODEL.", 502);
  }
  if (status === 504) {
    return new EstimatorError("The model took too long. Try again.", 504);
  }
  return new EstimatorError("The model returned an error. Try again.", 502);
}
