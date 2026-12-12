"use client";

import { useEffect, useRef, type ReactNode } from "react";

type IdeaMediaScrollProps = {
  children: ReactNode;
};

export function IdeaMediaScroll({ children }: IdeaMediaScrollProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const videos = [...el.querySelectorAll("video")];
    const visible = new WeakSet<HTMLVideoElement>();

    // Start downloading a video well before it scrolls into view, so it has
    // buffered by the time it plays. Without this, each video only begins to
    // load when it is already on screen and stutters while it catches up.
    const warm = (video: HTMLVideoElement) => {
      if (video.dataset.warmed) return;
      video.dataset.warmed = "1";
      video.preload = "auto";
      if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) video.load();
    };
    // The first video is usually above the fold: fetch it immediately.
    if (videos[0]) warm(videos[0]);
    const preload = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          warm(entry.target as HTMLVideoElement);
          preload.unobserve(entry.target);
        }
      },
      { root: null, rootMargin: "150% 0px", threshold: 0 },
    );
    for (const video of videos) preload.observe(video);
    const play = (video: HTMLVideoElement) => {
      visible.add(video);
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      warm(video);
      let tries = 0;
      const attempt = () => {
        if (!visible.has(video) || tries > 4) return;
        tries += 1;
        void video.play().catch(() => {
          window.setTimeout(attempt, 400);
        });
      };
      attempt();
    };

    const playback = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) play(video);
          else {
            visible.delete(video);
            video.pause();
          }
        }
      },
      { root: null, rootMargin: "240px 0px", threshold: 0.15 },
    );
    for (const video of videos) playback.observe(video);

    const retryImage = (event: Event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.retried) return;
      img.dataset.retried = "1";
      const src = img.currentSrc || img.src;
      img.src = src;
    };
    el.addEventListener("error", retryImage, true);

    return () => {
      el.removeEventListener("error", retryImage, true);
      playback.disconnect();
      preload.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className="idea-media">
      {children}
    </div>
  );
}
