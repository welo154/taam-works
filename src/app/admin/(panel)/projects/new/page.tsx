import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { ProjectEditor } from "@/app/admin/(panel)/projects/ProjectEditor";
import {
  cardHeightColumnApplied,
  locationColumnApplied,
  comingSoonColumnApplied,
  migrationApplied,
} from "@/lib/projects/db";

export const metadata: Metadata = { title: "Add project" };
export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  const [migrated, comingSoonReady, cardHeightReady, locationReady] =
    await Promise.all([
      migrationApplied(),
      comingSoonColumnApplied(),
      cardHeightColumnApplied(),
      locationColumnApplied(),
    ]);
  return (
    <div>
      <Link
        href="/admin/projects"
        className="text-sm text-neutral-400 transition hover:text-cream"
      >
        ← Projects
      </Link>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-neutral-500">
        New project
      </p>
      <h1 className="mb-8 mt-2 text-3xl font-bold tracking-tight text-cream md:text-4xl">
        Add project
      </h1>
      <ProjectEditor
        migrated={migrated}
        comingSoonReady={comingSoonReady}
        cardHeightReady={cardHeightReady}
        locationReady={locationReady}
        initial={{
          id: randomUUID(),
          isNew: true,
          slug: "",
          titleEn: "",
          titleAr: "",
          year: new Date().getFullYear(),
          descriptionEn: "",
          descriptionAr: "",
          location: "",
          tags: [],
          cardMeta: "",
          status: "draft",
          cover: null,
          rows: [],
          comingSoon: true,
          showOnHome: false,
          homeLayout: "third",
          worksLayout: "third",
          cardHeight: "medium",
        }}
      />
    </div>
  );
}
