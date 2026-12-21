/** Header that carries the access code. Shared by the browser and the server. */
export const ACCESS_HEADER = "x-access-code";

/** Codes are printable ASCII so they are always valid in an HTTP header. */
export function normalizeAccessCode(raw: string | null | undefined): string {
  return (raw ?? "").trim().replace(/[^\x21-\x7e]/g, "");
}
