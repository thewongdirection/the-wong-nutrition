import { z } from "zod";
import { MEAL_SLOTS } from "./types";

const nutrientsSchema = z.object({
  kcal: z.number(),
  protein: z.number(),
  carbs: z.number(),
  fat: z.number(),
});

/** Shape the vision model must return. Kept free of numeric bounds so it works as a structured-output schema; values are clamped afterwards. */
export const modelEstimateSchema = z.object({
  title: z.string(),
  items: z.array(
    z.object({
      name: z.string(),
      grams: z.number(),
      gramsLow: z.number(),
      gramsHigh: z.number(),
      per100g: nutrientsSchema,
      confidence: z.number(),
    }),
  ),
  notes: z.string(),
});
export type ModelEstimate = z.infer<typeof modelEstimateSchema>;

/** What /api/estimate returns to the browser. */
export const mealEstimateSchema = modelEstimateSchema.extend({ demo: z.boolean() });

export const IMAGE_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ImageMediaType = (typeof IMAGE_MEDIA_TYPES)[number];

/** About 3 MB of image once decoded. The app resizes photos well below this. */
export const MAX_IMAGE_BASE64_LENGTH = 4_000_000;
/** Largest request body the estimate route will read: the image plus a little JSON. */
export const MAX_ESTIMATE_BODY_BYTES = MAX_IMAGE_BASE64_LENGTH + 4_096;

export const estimateRequestSchema = z.object({
  image: z
    .string()
    .min(1)
    .max(MAX_IMAGE_BASE64_LENGTH)
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, "image must be base64"),
  mediaType: z.enum(IMAGE_MEDIA_TYPES),
  note: z.string().max(300).optional(),
  localTime: z.string().max(40).optional(),
});
export type EstimateRequest = z.infer<typeof estimateRequestSchema>;

const foodItemSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  baseGrams: z.number().finite().nonnegative(),
  baseGramsLow: z.number().finite().nonnegative(),
  baseGramsHigh: z.number().finite().nonnegative(),
  portion: z.number().finite().nonnegative(),
  per100g: nutrientsSchema,
  source: z.enum(["photo", "barcode", "manual"]),
  corrected: z.boolean(),
  // Absent on meals saved before the model reported it.
  confidence: z.number().min(0).max(100).optional(),
});

export const mealSchema = z.object({
  id: z.string().min(1),
  loggedAt: z.iso.datetime(),
  dayKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: z.string(),
  items: z.array(foodItemSchema),
  // An unknown value loses only the label, never the meal.
  slot: z.enum(MEAL_SLOTS).optional().catch(undefined),
  note: z.string().optional(),
});

const target = z.number().finite().positive().nullable();
export const targetsSchema = z.object({
  kcal: target,
  protein: target,
  carbs: target,
  fat: target,
});
