/**
 * Creates the Google Calendar event (with a Google Meet link) for a booking,
 * on the consultant's calendar, through the Calendar REST API.
 *
 * Needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN for
 * the Google account that hosts the meetings (scripts/google-refresh-token.mjs
 * produces the token). GOOGLE_CALENDAR_ID defaults to that account's main
 * calendar.
 */

export function googleConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN,
  );
}

async function accessToken() {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN ?? "",
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Google sign-in failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  return ((await response.json()) as { access_token: string }).access_token;
}

type CalendarEvent = {
  id: string;
  htmlLink?: string;
  hangoutLink?: string;
  conferenceData?: {
    createRequest?: { status?: { statusCode?: string } };
    entryPoints?: { entryPointType: string; uri: string }[];
  };
};

const meetLinkOf = (event: CalendarEvent) =>
  event.hangoutLink ??
  event.conferenceData?.entryPoints?.find((point) => point.entryPointType === "video")?.uri ??
  null;

export type Meeting = { eventId: string; meetLink: string | null; htmlLink: string | null };

export async function createMeeting(input: {
  /** Same id on retries, so a retry never makes a second meeting. */
  requestId: string;
  summary: string;
  description: string;
  start: Date;
  end: Date;
  timeZone: string;
  attendees: string[];
}): Promise<Meeting> {
  const token = await accessToken();
  const calendar = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID || "primary");
  const base = `https://www.googleapis.com/calendar/v3/calendars/${calendar}/events`;
  const response = await fetch(`${base}?conferenceDataVersion=1&sendUpdates=none`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      summary: input.summary,
      description: input.description,
      start: { dateTime: input.start.toISOString(), timeZone: input.timeZone },
      end: { dateTime: input.end.toISOString(), timeZone: input.timeZone },
      attendees: input.attendees.map((email) => ({ email })),
      conferenceData: {
        createRequest: {
          requestId: input.requestId,
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
      reminders: { useDefault: true },
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Google Calendar refused the event (${response.status}): ${detail.slice(0, 300)}`);
  }
  let event = (await response.json()) as CalendarEvent;

  // Google sometimes finishes making the Meet room a moment later.
  for (let attempt = 0; attempt < 4 && !meetLinkOf(event); attempt += 1) {
    if (event.conferenceData?.createRequest?.status?.statusCode === "failure") break;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const again = await fetch(`${base}/${encodeURIComponent(event.id)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (again.ok) event = (await again.json()) as CalendarEvent;
  }

  return { eventId: event.id, meetLink: meetLinkOf(event), htmlLink: event.htmlLink ?? null };
}
