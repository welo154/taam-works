/** Browser-side resize/re-encode so Storage never keeps full-size originals. */

const MAX_IMAGE_EDGE = 2400;
const IMAGE_QUALITY = 0.82;
const MAX_VIDEO_EDGE = 1280;
const VIDEO_BITS_PER_SECOND = 2_500_000;
const VIDEO_FPS = 30;

export type CompressedImage = {
  blob: Blob;
  mime: "image/webp" | "image/jpeg";
  width: number;
  height: number;
};

export type CompressedVideo = {
  blob: Blob;
  mime: "video/mp4" | "video/webm";
  width: number;
  height: number;
  poster: Blob | null;
};

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

function scaleToMax(width: number, height: number, maxEdge: number) {
  const scale = Math.min(1, maxEdge / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function pickRecorderMime(): "video/mp4" | "video/webm" | null {
  const candidates: Array<"video/mp4" | "video/webm"> = [
    "video/mp4",
    "video/webm",
  ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder !== "undefined" &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  return null;
}

/** Read a photo's pixel size without touching its bytes. */
export async function readImageSize(
  file: File,
): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

/** Resize and encode photos as WebP (or JPEG) — originals are not uploaded. */
export async function compressImage(file: File): Promise<CompressedImage> {
  const bitmap = await createImageBitmap(file);
  try {
    const size = scaleToMax(bitmap.width, bitmap.height, MAX_IMAGE_EDGE);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not compress this photo.");
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);

    const webp = await canvasToBlob(canvas, "image/webp", IMAGE_QUALITY);
    if (webp && webp.size > 0) {
      return { blob: webp, mime: "image/webp", ...size };
    }
    const jpeg = await canvasToBlob(canvas, "image/jpeg", IMAGE_QUALITY);
    if (!jpeg || jpeg.size <= 0) {
      throw new Error("Could not compress this photo.");
    }
    return { blob: jpeg, mime: "image/jpeg", ...size };
  } finally {
    bitmap.close();
  }
}

function grabPoster(
  video: HTMLVideoElement,
  width: number,
  height: number,
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(video, 0, 0, width, height);
  return canvasToBlob(canvas, "image/jpeg", IMAGE_QUALITY);
}

/**
 * Resolve once the video has played through. `ended` alone is not reliable:
 * some MP4s (e.g. exported with an audio track or edit list longer than the
 * picture) stop a few frames short of `duration` and never fire it, and
 * requestAnimationFrame stops entirely in a background tab. So a timer-based
 * watchdog also finishes the job when playback reaches the end and stops
 * moving, and fails loudly if it stalls anywhere else.
 */
function waitForPlaybackEnd(
  video: HTMLVideoElement,
  draw: () => void,
  onProgress?: (ratio: number) => void,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const duration =
      Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const started = performance.now();
    const limit = Math.max(60_000, duration * 4000);
    let lastTime = -1;
    let lastMoved = performance.now();
    let settled = false;
    let frame = 0;

    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      cancelAnimationFrame(frame);
      clearInterval(watchdog);
      video.onended = null;
      video.onerror = null;
      if (error) {
        reject(error);
        return;
      }
      draw();
      resolve();
    };

    const tick = () => {
      if (settled) return;
      draw();
      if (duration) onProgress?.(Math.min(0.99, video.currentTime / duration));
      frame = requestAnimationFrame(tick);
    };

    const watchdog = setInterval(() => {
      // Keep frames flowing even when rAF is throttled (hidden tab).
      if (document.hidden) draw();
      const now = performance.now();
      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        lastMoved = now;
      }
      if (video.ended) return finish();
      const nearEnd = duration > 0 && video.currentTime >= duration - 0.5;
      const stalledFor = now - lastMoved;
      if (nearEnd && (stalledFor > 800 || video.paused)) return finish();
      if (stalledFor > 5000) {
        if (duration && video.currentTime / duration > 0.9) return finish();
        return finish(new Error("Video playback stalled while compressing."));
      }
      if (now - started > limit) {
        finish(new Error("Video compression timed out."));
      }
    }, 250);

    video.onended = () => finish();
    video.onerror = () =>
      finish(new Error("Video playback failed while compressing."));
    frame = requestAnimationFrame(tick);
  });
}

/** Read size and a poster frame without re-encoding (fallback path). */
export async function readVideoInfo(file: File): Promise<{
  width: number;
  height: number;
  poster: Blob | null;
}> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Could not read this video."));
    });
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = Math.min(0.1, (video.duration || 1) / 2);
      setTimeout(resolve, 2000);
    });
    const posterSize = scaleToMax(width, height, MAX_VIDEO_EDGE);
    const poster = await grabPoster(video, posterSize.width, posterSize.height);
    return { width, height, poster };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Re-encode MP4/MOV/WEBM to a capped resolution and bitrate.
 * Silent output (no audio) so cover autoplay stays reliable.
 */
export async function compressVideo(
  file: File,
  onProgress?: (ratio: number) => void,
): Promise<CompressedVideo> {
  const mime = pickRecorderMime();
  if (!mime) {
    throw new Error("This browser cannot compress video. Try Chrome or Edge.");
  }

  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;

    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Could not read this video."));
    });

    const size = scaleToMax(
      video.videoWidth || 1280,
      video.videoHeight || 720,
      MAX_VIDEO_EDGE,
    );

    try {
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        video.currentTime = Math.min(0.1, (video.duration || 1) / 2);
        setTimeout(resolve, 2000);
      });
    } catch {
      /* poster frame optional */
    }
    const poster = await grabPoster(video, size.width, size.height);

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not compress this video.");
    if (typeof canvas.captureStream !== "function") {
      throw new Error("This browser cannot compress video. Try Chrome or Edge.");
    }

    const stream = canvas.captureStream(VIDEO_FPS);
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };

    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onerror = () => reject(new Error("Video compression failed."));
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mime });
        if (blob.size <= 0) {
          reject(new Error("Video compression produced an empty file."));
          return;
        }
        resolve(blob);
      };
    });

    video.currentTime = 0;
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      setTimeout(resolve, 500);
    });

    ctx.drawImage(video, 0, 0, size.width, size.height);
    recorder.start(250);
    const abort = () => {
      video.pause();
      if (recorder.state !== "inactive") recorder.stop();
      for (const track of stream.getTracks()) track.stop();
      done.catch(() => {});
    };
    try {
      await video.play();
    } catch {
      abort();
      throw new Error("Could not play this video for compression.");
    }

    try {
      await waitForPlaybackEnd(
        video,
        () => ctx.drawImage(video, 0, 0, size.width, size.height),
        onProgress,
      );
    } catch (error) {
      abort();
      throw error;
    }

    video.pause();
    // Let the recorder flush the last canvas frames before stopping.
    await new Promise((resolve) => setTimeout(resolve, 120));
    if (recorder.state !== "inactive") recorder.stop();
    for (const track of stream.getTracks()) track.stop();

    // Never wait forever for the recorder to hand back its file.
    const blob = await Promise.race([
      done,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Video compression did not finish.")), 8000),
      ),
    ]);
    onProgress?.(1);
    return { blob, mime, width: size.width, height: size.height, poster };
  } finally {
    URL.revokeObjectURL(url);
  }
}
