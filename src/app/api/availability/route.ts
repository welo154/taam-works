import { NextResponse } from "next/server";
import { loadAvailability } from "@/lib/booking/settings";
import { zoneCity, zoneLabel } from "@/lib/booking/time";

export const dynamic = "force-dynamic";

/** Open consultation slots for the booking dialog. */
export async function GET() {
  try {
    const { availability } = await loadAvailability();
    return NextResponse.json(
      {
        data: {
          ...availability,
          zoneName: `${zoneCity(availability.timezone)} time`,
          zoneLabel: zoneLabel(availability.timezone),
        },
      },
      // Short shared cache: slots change only when someone books.
      { headers: { "Cache-Control": "public, s-maxage=20, stale-while-revalidate=40" } },
    );
  } catch (error) {
    console.error("[availability] could not load slots.", error);
    return NextResponse.json(
      { error: { code: "unavailable", message: "Booking times could not be loaded." } },
      { status: 503 },
    );
  }
}
