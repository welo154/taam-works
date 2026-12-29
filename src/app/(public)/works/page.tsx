import type { Metadata } from "next";
import { PortfolioStatus } from "@/components/projects/PortfolioStatus";
import { ProjectGrid } from "@/components/projects/ProjectGrid";
import { worksIntro } from "@/content/site";
import { getWorksProjects } from "@/lib/projects/queries";

export const metadata: Metadata = {
  title: "Works - Branding & Design Projects",
  description: worksIntro.lead,
  alternates: { canonical: "/works" },
};

// Rebuilt at most every five minutes; dashboard saves refresh it at once.
export const revalidate = 300;

export default async function WorksPage() {
  const result = await getWorksProjects();

  return (
    <>
      <div className="works-banner" />
      <section className="works-page" aria-labelledby="works-heading">
        <h1 id="works-heading" className="works-lead load-rise">
          <span className="works-lead-line">
            {worksIntro.lineOne} {worksIntro.lineTwoLead}{" "}
          </span>
          <span className="works-lead-mark">{worksIntro.mark}</span>
        </h1>
        <p
          className="works-intro load-rise"
          style={{ "--load-i": 1 } as React.CSSProperties}
        >{worksIntro.lead}</p>
        <div className="site-shell">
          {result.ok ? (
            result.data.length > 0 ? (
              <ProjectGrid
                placements={result.data}
                labelledBy="works-heading"
              />
            ) : (
              <PortfolioStatus message="No published projects yet." />
            )
          ) : (
            <PortfolioStatus message={result.message} />
          )}
        </div>
      </section>
    </>
  );
}
