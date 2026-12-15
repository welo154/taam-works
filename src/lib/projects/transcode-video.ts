/**
 * Fast video compression with WebCodecs (via mediabunny).
 *
 * The older path in compress-media.ts plays the whole video in real time
 * into a canvas and records it, so a 60 s film takes 60 s or more before the
 * upload even starts. This encodes as fast as the machine allows (usually
 * several times faster than real time with hardware encoding) and keeps the
 * original frame rate. Files that are already web-sized skip encoding.
 */

const MAX_EDGE = 1920;
const TARGET_BITS_PER_SECOND = 3_000_000;

export type TranscodedVideo = {
  blob: Blob;
  mime: "video/mp4";
  width: number;
  height: number;
  /** True when the original file was kept because it was already light. */
  original: boolean;
};

function even(n: number) {
  return Math.max(2, Math.round(n / 2) * 2);
}

/**
 * Returns null when this browser can't do it (no WebCodecs / no H.264
 * encoder), so the caller can fall back to the real-time path.
 */
export async function transcodeVideo(
  file: File,
  onProgress?: (ratio: number) => void,
): Promise<TranscodedVideo | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") {
    return null;
  }
  const mb = await import("mediabunny");

  const input = new mb.Input({
    source: new mb.BlobSource(file),
    formats: mb.ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return null;
    const srcW = track.displayWidth;
    const srcH = track.displayHeight;
    const duration = await input.computeDuration();
    const scale = Math.min(1, MAX_EDGE / Math.max(srcW, srcH, 1));
    const width = even(srcW * scale);
    const height = even(srcH * scale);

    // Already light enough: upload the file as it is, no waiting.
    const bitsPerSecond = duration > 0 ? (file.size * 8) / duration : Infinity;
    if (
      file.type === "video/mp4" &&
      scale === 1 &&
      bitsPerSecond <= TARGET_BITS_PER_SECOND * 1.2
    ) {
      onProgress?.(1);
      return { blob: file, mime: "video/mp4", width: srcW, height: srcH, original: true };
    }

    if (!(await mb.canEncodeVideo("avc", { width, height, bitrate: TARGET_BITS_PER_SECOND }))) {
      return null;
    }

    const output = new mb.Output({
      format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
      target: new mb.BufferTarget(),
    });
    const conversion = await mb.Conversion.init({
      input,
      output,
      video: {
        codec: "avc",
        width,
        height,
        fit: "fill",
        bitrate: TARGET_BITS_PER_SECOND,
        keyFrameInterval: 2,
        forceTranscode: true,
      },
      // Silent output, same as before, so cover autoplay stays reliable.
      audio: { discard: true },
    });
    if (!conversion.isValid) return null;
    conversion.onProgress = (progress) => onProgress?.(Math.min(0.99, progress));
    await conversion.execute();

    const buffer = output.target.buffer;
    if (!buffer || buffer.byteLength === 0) return null;
    const blob = new Blob([buffer], { type: "video/mp4" });
    onProgress?.(1);
    // Never upload something bigger than what the person picked.
    if (blob.size >= file.size && file.type === "video/mp4") {
      return { blob: file, mime: "video/mp4", width: srcW, height: srcH, original: true };
    }
    return { blob, mime: "video/mp4", width, height, original: false };
  } finally {
    input.dispose();
  }
}
