import type { Metadata } from "next";
import { contact } from "@/content/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "How TAAM Works handles the details you share when you book a consultation or contact the studio.",
  alternates: { canonical: "/privacy" },
};

const UPDATED = "3 December 2026";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold uppercase tracking-tight text-cream md:text-2xl">{title}</h2>
      <div className="mt-3 space-y-3 text-base leading-relaxed text-cream/80 md:text-lg">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <article className="site-shell max-w-3xl py-[var(--space-section)]">
      <h1 className="text-4xl font-bold uppercase tracking-tight text-cream md:text-6xl">
        Privacy policy
      </h1>
      <p className="mt-4 text-sm text-cream/60">Last updated {UPDATED}</p>

      <Section title="Who we are">
        <p>
          TAAM Works (taamworks.com) is an interdisciplinary design studio. This
          page explains what we do with the information you give us on this
          website.
        </p>
      </Section>

      <Section title="What we collect">
        <p>
          When you book a free consultation or contact us, we collect what you
          enter in the form: your name, email address, phone number, the service
          you are interested in, the date and time you choose, and any message
          you write. We also note which page you sent it from.
        </p>
        <p>
          We do not use advertising trackers, and we do not sell or rent your
          information to anyone.
        </p>
      </Section>

      <Section title="How we use it">
        <p>
          Only to arrange and hold your consultation and to reply to you. That
          means: saving your request, emailing you a confirmation, creating a
          Google Calendar event with a Google Meet link for the meeting, and
          sharing your details with the TAAM Works team member who will meet
          you.
        </p>
      </Section>

      <Section title="Services we rely on">
        <p>
          Your request is stored in our database hosted by Supabase. Emails are
          sent through Resend. Meetings are created in Google Calendar and held
          on Google Meet. The website is hosted by Vercel. These providers
          process the information only to deliver their service to us.
        </p>
        <p>
          Our use of information received from Google APIs follows the Google
          API Services User Data Policy, including its Limited Use
          requirements. We use Google Calendar access only to create the
          meeting events for consultations booked on this website.
        </p>
      </Section>

      <Section title="How long we keep it">
        <p>
          We keep consultation requests for as long as they are useful for
          following up with you, and delete them when they are no longer
          needed, or sooner if you ask.
        </p>
      </Section>

      <Section title="Your choices">
        <p>
          You can ask us to see, correct or delete the information we hold about
          you at any time by writing to{" "}
          <a href={`mailto:${contact.email}`} className="text-yellow underline underline-offset-4">
            {contact.email}
          </a>
          .
        </p>
      </Section>
    </article>
  );
}
