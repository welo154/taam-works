"use server";

import { revalidatePath } from "next/cache";
import { isAdmin } from "@/lib/admin-session";
import { emailConfigured, sendEmail } from "@/lib/booking/email";
import { taamEmail } from "@/lib/booking/email-template";
import {
  cleanWeekly,
  consultantEmailList,
  toRow,
  type BookingSettings,
} from "@/lib/booking/settings";
import { DATE_PATTERN, isValidZone } from "@/lib/booking/time";
import { db } from "@/lib/supabase/rest";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const SIGNED_OUT = "You are not signed in to the dashboard.";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const whole = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

export async function saveAvailability(input: BookingSettings): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, error: SIGNED_OUT };

  if (!isValidZone(input.timezone)) return { ok: false, error: "Choose a valid time zone." };
  if (!whole(input.slotMinutes, 15, 240)) {
    return { ok: false, error: "Meeting length must be between 15 and 240 minutes." };
  }
  if (!whole(input.minNoticeHours, 0, 720)) {
    return { ok: false, error: "Notice must be between 0 and 720 hours." };
  }
  if (!whole(input.maxDaysAhead, 1, 365)) {
    return { ok: false, error: "Booking window must be between 1 and 365 days." };
  }
  const consultantEmails = consultantEmailList(input.consultantEmail);
  const badEmail = consultantEmails.find((address) => !EMAIL.test(address));
  if (badEmail) {
    return { ok: false, error: `"${badEmail}" is not a valid email. Separate addresses with commas.` };
  }
  const consultantEmail = consultantEmails.join(", ");

  const settings: BookingSettings = {
    timezone: input.timezone,
    slotMinutes: input.slotMinutes,
    weekly: cleanWeekly(input.weekly ?? {}),
    blockedDates: [...new Set(input.blockedDates.filter((date) => DATE_PATTERN.test(date)))].sort(),
    minNoticeHours: input.minNoticeHours,
    maxDaysAhead: input.maxDaysAhead,
    consultantName: input.consultantName.trim().slice(0, 120),
    consultantEmail,
  };

  try {
    await db("booking_settings", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(toRow(settings)),
    });
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error: /booking_settings/.test(text)
        ? "Run the bookings database update in Supabase first (supabase/migrations/20261121000002_bookings.sql)."
        : `Could not save: ${text}`,
    };
  }
  revalidatePath("/admin/availability");
  return { ok: true, message: "Saved. The booking form uses these times now." };
}

export async function sendTestEmail(to: string): Promise<ActionResult> {
  if (!(await isAdmin())) return { ok: false, error: SIGNED_OUT };
  const addresses = consultantEmailList(to);
  if (!addresses.length || addresses.some((address) => !EMAIL.test(address))) {
    return { ok: false, error: "Enter the consultant email first." };
  }
  if (!emailConfigured()) {
    return { ok: false, error: "Email is not connected yet: add RESEND_API_KEY in Vercel." };
  }
  try {
    await sendEmail({
      to: addresses,
      subject: "TAAM Works booking emails are working",
      ...taamEmail({
        subject: "TAAM Works booking emails are working",
        preheader: "A test from the TAAM Works dashboard.",
        hero: "visitor",
        eyebrow: "Test email",
        headline: ["IT", "WORKS."],
        intro: "This is a test from the TAAM Works dashboard. Booking confirmations will look like this.",
      }),
    });
    return { ok: true, message: `Test email sent to ${addresses.join(" and ")}.` };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
