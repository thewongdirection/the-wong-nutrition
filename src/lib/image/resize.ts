/** Longest edge sent to the model. Larger photos cost more tokens for little gain. */
const MAX_EDGE = 1568;
const JPEG_QUALITY = 0.85;

export interface PreparedImage {
  /** Base64 without the data-URL prefix. */
  base64: string;
  mediaType: "image/jpeg";
  /** Data URL for showing the photo on screen. */
  previewUrl: string;
}

/** Opens the photo, replacing the browser's technical error with one the user can act on. */
async function decodePhoto(file: File): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This photo could not be opened. Try a JPEG or PNG, or take a new photo.");
  }
}

/** Downscales a photo in the browser and re-encodes it as JPEG, which also drops location metadata. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  const bitmap = await decodePhoto(file);
  try {
    const ratio = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot process photos.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const previewUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    return { base64: previewUrl.slice(previewUrl.indexOf(",") + 1), mediaType: "image/jpeg", previewUrl };
  } finally {
    bitmap.close();
  }
}
