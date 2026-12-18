// Read the QR code on a flyer. Decoding is deterministic (jsQR on raw pixels).
// We never ask the AI to read a QR: vision models guess URLs. We never fetch the decoded URL from the server.
import sharp from "sharp";
import jsQR from "jsqr";

const MAX_PIXELS = 40_000_000; // refuse absurd images before decoding

// Try the image as-is, then resized: jsQR misses codes that are very small or very large in the frame.
export async function decodeQr(image: Buffer): Promise<string | null> {
  try {
    const meta = await sharp(image).metadata();
    if (!meta.width || !meta.height || meta.width * meta.height > MAX_PIXELS) return null;
    for (const width of [null, 1600, 1000]) {
      let img = sharp(image).rotate().ensureAlpha();
      if (width) img = img.resize({ width });
      const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
      const hit = jsQR(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), info.width, info.height);
      if (hit?.data) return hit.data;
    }
  } catch {
    // unreadable image: no QR, not an error for the pipeline
  }
  return null;
}
