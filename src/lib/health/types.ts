import { z } from "zod";

/** What the app knows about calories burned on one day. */
export const burnedSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), kcal: z.number() }),
  /** Connected, but Google Health has nothing for the day. Not the same as zero. */
  z.object({ status: z.literal("no_data") }),
  /** The server has no Google credentials yet. */
  z.object({ status: z.literal("not_configured") }),
  z.object({ status: z.literal("not_connected") }),
  /** Access was withdrawn, expired or not fully granted. */
  z.object({ status: z.literal("reconnect") }),
  /** Signed in with a Google account that has no Google Health profile. */
  z.object({ status: z.literal("no_health_account") }),
  z.object({ status: z.literal("unavailable") }),
]);
export type Burned = z.infer<typeof burnedSchema>;
