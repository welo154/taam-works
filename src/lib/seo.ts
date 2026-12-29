import type { Project } from "@/lib/projects/types";

/** Default link preview: the wordmark on the site background, 1200x630. */
export const SHARE_IMAGE = {
  url: "/brand/share-card.png",
  width: 1200,
  height: 630,
  alt: "TaamWorks",
};

/** Still image for a project. Video covers use their poster, never the MP4. */
export function projectImage(project: Project): string | undefined {
  const { cover } = project;
  return cover.kind === "video" ? cover.posterSrc : cover.src || undefined;
}

/** Search snippet of at most 160 characters, cut between words. */
export function snippet(text: string, max = 160) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,.;:]+$/, "")}…`;
}
