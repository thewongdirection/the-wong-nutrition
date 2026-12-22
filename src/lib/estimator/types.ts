import type { EstimateRequest } from "@/lib/nutrition/schema";
import type { MealEstimate } from "@/lib/nutrition/types";

/** One way of turning a meal photo into an estimate. Swappable per provider. */
export interface Estimator {
  estimate(request: EstimateRequest): Promise<MealEstimate>;
}

/** A failure the user can act on. The message is safe to show. */
export class EstimatorError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "EstimatorError";
  }
}
