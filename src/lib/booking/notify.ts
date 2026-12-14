import { contact } from "@/content/site";
import { emailConfigured, sendEmail } from "@/lib/booking/email";
import { shortDay, taamEmail } from "@/lib/booking/email-template";
import { createMeeting, googleConfigured } from "@/lib/booking/google";
import { consultantEmailList, type BookingSettings } from "@/lib/booking/settings";
import { addMinutes, longDate, zoneCity, zoneLabel } from "@/lib/booking/time";
import { dbUpdate } from "@/lib/supabase/rest";

export type Booking = {
  id: string;
  name: string;
  email: string;
  phone: string;
  service: string;
  date: string;
  time: string;
  start: Date;
  sourcePage: string | null;
};

const compact = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

/** "Add to Google Calendar" link for the visitor. */
function calendarLink(booking: Booking, end: Date, meetLink: string | null) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Consultation with TAAM Works — ${booking.service}`,
    dates: `${compact(booking.start)}/${compact(end)}`,
    details: meetLink ? `Join with Google Meet: ${meetLink}` : "Consultation with TAAM Works.",
    location: meetLink ?? "Google Meet",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/**
 * Everything that happens after a booking is saved. Each step is independent:
 * one failing (say, Google) never stops the others (say, the emails).
 *   1. Consultant: new booking, with the topic and the visitor's details.
 *   2. Google Calendar event with a Google Meet link.
 *   3. Visitor: confirmation with date, time and the Meet link.
 *   4. Consultant: confirmation with the Meet link.
 */
export async function runBookingAutomation(booking: Booking, settings: BookingSettings) {
  const minutes = settings.slotMinutes;
  const end = new Date(booking.start.getTime() + minutes * 60_000);
  const zone = `${zoneCity(settings.timezone)} time (${zoneLabel(settings.timezone, booking.start)})`;
  const day = shortDay(booking.date);
  const span = `${booking.time} – ${addMinutes(booking.time, minutes)}`;
  const year = booking.date.slice(0, 4);
  const firstName = booking.name.split(" ")[0];
  const consultants = consultantEmailList(settings.consultantEmail);
  const consultant = consultants[0] ?? "";
  const consultantName = settings.consultantName.trim() || "the TAAM Works team";
  const canEmail = emailConfigured();
  const problems: string[] = [];

  const visitorRows = [
    { label: "Name", value: booking.name },
    { label: "Email", value: booking.email, href: `mailto:${booking.email}` },
    { label: "Phone", value: booking.phone, href: `tel:${booking.phone.replace(/[^\d+]/g, "")}` },
    { label: "Topic", value: booking.service },
    ...(booking.sourcePage ? [{ label: "Booked from", value: booking.sourcePage }] : []),
  ];

  // 1. Consultant: who is coming and what about.
  if (canEmail && consultants.length) {
    try {
      const subject = `New consultation: ${booking.service} — ${booking.name}, ${longDate(booking.date)} ${booking.time}`;
      const mail = taamEmail({
        subject,
        preheader: `${booking.name} · ${day} ${booking.time} · ${booking.service}`,
        hero: "details",
        eyebrow: "For the consultant",
        headline: ["NEW", "BOOKING."],
        intro: `${booking.name} booked a free ${minutes}-minute consultation about ${booking.service}. The Google Meet link follows in a separate email.`,
        when: { day, time: booking.time, zone: `${zoneCity(settings.timezone)} (${zoneLabel(settings.timezone, booking.start)}) · ${minutes} min`, style: "bar" },
        rows: visitorRows,
        secondary: { label: `Reply to ${firstName}`, href: `mailto:${booking.email}` },
      });
      await sendEmail({ to: consultants, replyTo: booking.email, subject, ...mail });
    } catch (error) {
      problems.push(`consultant details email: ${String(error)}`);
    }
  }

  // 2. The meeting itself.
  let meetLink: string | null = null;
  if (googleConfigured()) {
    try {
      const meeting = await createMeeting({
        requestId: `taam-${booking.id}`,
        summary: `TAAM Works consultation — ${booking.service} (${booking.name})`,
        description: [
          `Free consultation booked on taamworks.com.`,
          ``,
          `Topic: ${booking.service}`,
          `Name: ${booking.name}`,
          `Email: ${booking.email}`,
          `Phone: ${booking.phone}`,
        ].join("\n"),
        start: booking.start,
        end,
        timeZone: settings.timezone,
        attendees: [booking.email, ...consultants],
      });
      meetLink = meeting.meetLink;
      await dbUpdate(`inquiries?id=eq.${booking.id}`, {
        meet_link: meeting.meetLink,
        calendar_event_id: meeting.eventId,
      }).catch((error) => problems.push(`saving the meeting: ${String(error)}`));
    } catch (error) {
      problems.push(`Google Meet: ${String(error)}`);
    }
  }

  // 3. Visitor: confirmed, here is when and where.
  if (canEmail) {
    try {
      const subject = `Confirmed: your TAAM Works consultation on ${longDate(booking.date)} at ${booking.time}`;
      const mail = taamEmail({
        subject,
        preheader: `${day}, ${span} ${zoneCity(settings.timezone)} time. Your Google Meet link is inside.`,
        hero: "visitor",
        eyebrow: "Free consultation",
        headline: ["YOU’RE", "BOOKED."],
        intro: `Hi ${firstName}, thank you for booking a free consultation with TAAM Works. ${consultantName === "the TAAM Works team" ? "We" : consultantName} will meet you on Google Meet at the time below.`,
        when: { day, time: span, zone: `${zone} · ${year}`, style: "card", footer: { label: "Topic", value: booking.service } },
        primary: meetLink ? { label: "Join Google Meet", href: meetLink } : undefined,
        secondary: { label: "Add to Google Calendar", href: calendarLink(booking, end, meetLink) },
        linkNote: meetLink
          ? meetLink.replace(/^https?:\/\//, "")
          : "We will email you the Google Meet link before your consultation.",
        outro: `Need another time? Just reply to this email or write to ${contact.email}.`,
      });
      await sendEmail({ to: booking.email, replyTo: consultant || contact.email, subject, ...mail });
    } catch (error) {
      problems.push(`visitor confirmation: ${String(error)}`);
    }
  }

  // 4b. Consultant: no Meet link could be made, so they must send one by hand.
  if (canEmail && consultants.length && !meetLink) {
    try {
      const subject = `Action needed: send a Meet link to ${booking.name}, ${longDate(booking.date)} ${booking.time}`;
      const mail = taamEmail({
        subject,
        preheader: `No Google Meet link was created for ${booking.name}. Please send one.`,
        hero: "details",
        eyebrow: "Action needed",
        headline: ["SEND A", "LINK."],
        intro: `The Google Meet link for ${booking.name} could not be created automatically. ${firstName} was told the link will follow by email, so please create a meeting and send it to them.`,
        when: { day, time: span, zone: `${zone} · ${year}`, style: "card", footer: { label: "With", value: `${booking.name} · ${booking.email}`, href: `mailto:${booking.email}` } },
        secondary: { label: `Email ${firstName}`, href: `mailto:${booking.email}` },
      });
      await sendEmail({ to: consultants, replyTo: booking.email, subject, ...mail });
    } catch (error) {
      problems.push(`consultant missing-link email: ${String(error)}`);
    }
  }

  // 4. Consultant: the meeting link.
  if (canEmail && consultants.length && meetLink) {
    try {
      const subject = `Google Meet link: ${booking.name}, ${longDate(booking.date)} ${booking.time}`;
      const mail = taamEmail({
        subject,
        preheader: `${day}, ${span} with ${booking.name}. Join link inside.`,
        hero: "meet",
        eyebrow: "Meeting confirmed",
        headline: ["LET’S", "MEET."],
        intro: `Your consultation with ${booking.name} about ${booking.service} is confirmed and on your calendar.`,
        when: { day, time: span, zone: `${zone} · ${year}`, style: "card", footer: { label: "With", value: `${booking.name} · ${booking.email}`, href: `mailto:${booking.email}` } },
        primary: { label: "Join Google Meet", href: meetLink },
        linkNote: meetLink.replace(/^https?:\/\//, ""),
      });
      await sendEmail({ to: consultants, replyTo: booking.email, subject, ...mail });
    } catch (error) {
      problems.push(`consultant meeting email: ${String(error)}`);
    }
  }

  await dbUpdate(`inquiries?id=eq.${booking.id}`, {
    notified_at: new Date().toISOString(),
  }).catch(() => undefined);

  if (problems.length > 0) {
    console.error(`[booking ${booking.id}] automation problems:\n- ${problems.join("\n- ")}`);
  }
  return { meetLink, problems };
}
