import Link from "next/link";
import { ProjectImage } from "@/components/projects/ProjectImage";
import { THIRD_CARD_FRAMES } from "@/lib/projects/editor-types";
import type { Project, ProjectLayout } from "@/lib/projects/types";

const spanClass: Record<ProjectLayout, string> = {
  third: "col-span-6 sm:col-span-3 lg:col-span-2",
  half: "col-span-6 sm:col-span-3 lg:col-span-3",
  wide: "col-span-6 lg:col-span-4",
  full: "col-span-6",
};

type ProjectCardProps = {
  project: Project;
  layout: ProjectLayout;
};

export function ProjectCard({ project, layout }: ProjectCardProps) {
  const { cover } = project;
  const cardHeight = project.cardHeight ?? "medium";
  const preset = THIRD_CARD_FRAMES[cardHeight];
  // A tall card with a portrait video cover keeps the column width but takes
  // the video's own height, so the video is never cropped.
  const fitsVideo =
    layout === "third" &&
    cardHeight === "tall" &&
    cover.kind === "video" &&
    cover.height > cover.width;
  const frame =
    layout !== "third"
      ? { width: cover.width, height: cover.height }
      : fitsVideo
        ? {
            width: preset.width,
            height: Math.round((preset.width * cover.height) / cover.width),
          }
        : preset;
  // On phones every card runs full width, so each keeps its own shape,
  // held between 3:4 portrait and 16:9 landscape.
  const mobileRatio = Math.min(
    16 / 9,
    Math.max(3 / 4, frame.width / Math.max(frame.height, 1)),
  ).toFixed(4);
  const labels = project.homeLabels ?? [
    project.title.toUpperCase(),
    project.cardMeta ?? String(project.projectYear),
  ];
  const sizes =
    layout === "full"
      ? "100vw"
      : layout === "wide"
        ? "(max-width: 1024px) 100vw, 887px"
        : layout === "half"
          ? "(max-width: 1024px) 50vw, 50vw"
          : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw";

  return (
    <article
      className={`${spanClass[layout]} self-start${project.tightGap ? " project-card-tight" : ""}${project.cardAlign ? " project-card-sized" : ""}`}
      style={
        project.cardAlign
          ? ({
              "--card-width": `${frame.width}px`,
              "--card-align": project.cardAlign,
            } as React.CSSProperties)
          : undefined
      }
    >
      <Link
        href={`/works/${project.slug}`}
        className="project-card-link group block focus-visible:outline-offset-4"
      >
        <div
          className={`project-card-label${project.captionItalic ? " project-card-label-italic" : ""}`}
          data-reveal
        >
          {labels.map((label, index) => (
            <span key={`${label}-${index}`}>{label}</span>
          ))}
        </div>
        <div
          className="project-cover overflow-hidden bg-cream/5"
          data-reveal="clip"
          style={{ "--cover-ratio-mobile": mobileRatio } as React.CSSProperties}
        >
          {cover.kind === "video" ? (
            <div
              className="relative w-full"
              style={{ aspectRatio: `${frame.width} / ${frame.height}` }}
            >
              {cover.posterSrc ? (
                // eslint-disable-next-line @next/next/no-img-element -- poster underlay until video paints
                <img
                  src={cover.posterSrc}
                  alt=""
                  width={frame.width}
                  height={frame.height}
                  className="absolute inset-0 h-full w-full object-cover"
                  aria-hidden
                />
              ) : null}
              <video
                className="relative z-[1] h-full w-full object-cover transition-opacity duration-300 group-hover:opacity-90"
                src={cover.src}
                poster={cover.posterSrc}
                width={frame.width}
                height={frame.height}
                muted
                playsInline
                loop
                autoPlay
                preload="auto"
                aria-label={cover.alt}
              />
            </div>
          ) : (
            <ProjectImage
              src={cover.src}
              alt={cover.alt}
              width={frame.width}
              height={frame.height}
              slug={project.slug}
              className="w-full object-cover transition-opacity duration-300 group-hover:opacity-90"
              sizes={sizes}
              // Covers are shown exactly as uploaded, at full quality.
              unoptimized
            />
          )}
        </div>
      </Link>
    </article>
  );
}
