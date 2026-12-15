import { db, SupabaseError } from "@/lib/supabase/rest";
import {
  addDays,
  DATE_PATTERN,
  isValidZone,
  TIME_PATTERN,
  todayIn,
  weekdayOf,
  zonedToUtc,
} from "@/lib/booking/time";

export type BookingSettings = {
  timezone: string;
  slotMinutes: number;
  /** Weekday ("0" = Sunday) -> start times. */
  weekly: Record<string, string[]>;
  blockedDates: string[];
  minNoticeHours: number;
  maxDaysAhead: number;
  consultantName: string;
  consultantEmail: string;
};

type SettingsRow = {
  timezone: string;
  slot_minutes: number;
  weekly: Record<string, string[]> | null;
  blocked_dates: string[] | null;
  min_notice_hours: number;
  max_days_ahead: number;
  consultant_name: string;
  consultant_email: string;
};

const WEEKDAY_HOURS = ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];

/** Used until the database update has been run. */
export const DEFAULT_SETTINGS: BookingSettings = {
  timezone: "Europe/London",
  slotMinutes: 30,
  weekly: { "0": WEEKDAY_HOURS, "1": WEEKDAY_HOURS, "2": WEEKDAY_HOURS, "3": WEEKDAY_HOURS, "4": WEEKDAY_HOURS },
  blockedDates: [],
  minNoticeHours: 12,
  maxDaysAhead: 45,
  consultantName: "",
  consultantEmail: "",
};

function fromRow(row: SettingsRow): BookingSettings {
  return {
    timezone: isValidZone(row.timezone) ? row.timezone : DEFAULT_SETTINGS.timezone,
    slotMinutes: row.slot_minutes,
    weekly: cleanWeekly(row.weekly ?? {}),
    blockedDates: (row.blocked_dates ?? []).filter((date) => DATE_PATTERN.test(date)),
    minNoticeHours: row.min_notice_hours,
    maxDaysAhead: row.max_days_ahead,
    consultantName: row.consultant_name ?? "",
    consultantEmail: row.consultant_email ?? "",
  };
}

export function cleanWeekly(weekly: Record<string, unknown>) {
  const clean: Record<string, string[]> = {};
  for (let day = 0; day < 7; day += 1) {
    const times = weekly[String(day)];
    if (!Array.isArray(times)) continue;
    const valid = [...new Set(times.filter((time): time is string =>
      typeof time === "string" && TIME_PATTERN.test(time),
    ))].sort();
    if (valid.length > 0) clean[String(day)] = valid;
  }
  return clean;
}

export function toRow(settings: BookingSettings) {
  return {
    id: 1,
    timezone: settings.timezone,
    slot_minutes: settings.slotMinutes,
    weekly: settings.weekly,
    blocked_dates: settings.blockedDates,
    min_notice_hours: settings.minNoticeHours,
    max_days_ahead: settings.maxDaysAhead,
    consultant_name: settings.consultantName,
    consultant_email: settings.consultantEmail,
    updated_at: new Date().toISOString(),
  };
}

/** Settings plus whether the bookings database update has been run. */
export async function loadBookingSettings(): Promise<{
  settings: BookingSettings;
  ready: boolean;
}> {
  try {
    const [row] = await db<SettingsRow[]>("booking_settings?id=eq.1&select=*");
    return { settings: row ? fromRow(row) : DEFAULT_SETTINGS, ready: true };
  } catch (error) {
    if (error instanceof SupabaseError && error.status < 500) {
      return { settings: DEFAULT_SETTINGS, ready: false };
    }
    throw error;
  }
}

/** Start instants (ms) of open bookings from now on. */
async function bookedStarts(now: Date) {
  try {
    const rows = await db<{ slot_start: string }[]>(
      `inquiries?select=slot_start&slot_start=gte.${encodeURIComponent(now.toISOString())}&status=neq.closed`,
    );
    return new Set(rows.map((row) => new Date(row.slot_start).getTime()));
  } catch {
    return new Set<number>();
  }
}

export type Availability = {
  timezone: string;
  slotMinutes: number;
  /** Date -> open start times, only days with at least one. */
  days: Record<string, string[]>;
};

export function openSlots(
  settings: BookingSettings,
  booked: Set<number>,
  now = new Date(),
): Availability {
  const earliest = now.getTime() + settings.minNoticeHours * 3_600_000;
  const blocked = new Set(settings.blockedDates);
  const today = todayIn(settings.timezone, now);
  const days: Record<string, string[]> = {};
  for (let offset = 0; offset <= settings.maxDaysAhead; offset += 1) {
    const date = addDays(today, offset);
    if (blocked.has(date)) continue;
    const times = settings.weekly[String(weekdayOf(date))] ?? [];
    const open = times.filter((time) => {
      const start = zonedToUtc(date, time, settings.timezone).getTime();
      return start >= earliest && !booked.has(start);
    });
    if (open.length > 0) days[date] = open;
  }
  return { timezone: settings.timezone, slotMinutes: settings.slotMinutes, days };
}

export async function loadAvailability(now = new Date()) {
  const { settings, ready } = await loadBookingSettings();
  const booked = ready ? await bookedStarts(now) : new Set<number>();
  return { settings, ready, availability: openSlots(settings, booked, now) };
}

/** The consultant email setting can hold several addresses, separated by commas. */
export function consultantEmailList(value: string): string[] {
  const seen = new Set<string>();
  return value
    .split(/[,;\s]+/)
    .map((address) => address.trim())
    .filter((address) => {
      const key = address.toLowerCase();
      if (!address || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
