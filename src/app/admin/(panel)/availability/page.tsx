import type { Metadata } from "next";
import { AvailabilityEditor } from "@/app/admin/(panel)/availability/AvailabilityEditor";
import { cardPad, eyebrow, pageTitle } from "@/app/admin/ui";
import { emailConfigured } from "@/lib/booking/email";
import { googleConfigured } from "@/lib/booking/google";
import { loadBookingSettings } from "@/lib/booking/settings";
import { supabaseConfigured } from "@/lib/supabase/rest";

export const metadata: Metadata = { title: "Availability" };
export const dynamic = "force-dynamic";

export default async function AvailabilityPage() {
  if (!supabaseConfigured()) {
    return (
      <p className={`${cardPad} text-sm text-neutral-300`}>
        The database is not connected. Set SUPABASE_URL and SUPABASE_SECRET_KEY.
      </p>
    );
  }

  let loaded: Awaited<ReturnType<typeof loadBookingSettings>> | null = null;
  try {
    loaded = await loadBookingSettings();
  } catch {
    loaded = null;
  }

  return (
    <div className="space-y-8">
      <header>
        <p className={eyebrow}>Bookings</p>
        <h1 className={`${pageTitle} mt-2`}>Availability</h1>
        <p className="mt-3 max-w-2xl text-sm text-neutral-400">
          The times visitors can book a free consultation. A booked time
          disappears from the form; closing that request frees it again.
        </p>
      </header>
      {loaded ? (
        <AvailabilityEditor
          initial={loaded.settings}
          ready={loaded.ready}
          email={emailConfigured()}
          google={googleConfigured()}
        />
      ) : (
        <p className={`${cardPad} text-sm text-red-300`}>
          The booking settings could not be loaded. Check that the database is running.
        </p>
      )}
    </div>
  );
}
