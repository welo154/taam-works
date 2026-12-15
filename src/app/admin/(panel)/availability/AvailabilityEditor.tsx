"use client";

import { useMemo, useState, useTransition } from "react";
import {
  saveAvailability,
  sendTestEmail,
  type ActionResult,
} from "@/app/admin/(panel)/availability/actions";
import { btnGhost, btnPrimary, btnSmall, cardPad, input, label } from "@/app/admin/ui";
import type { BookingSettings } from "@/lib/booking/settings";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LENGTHS = [15, 20, 30, 45, 60, 90];
const ZONES = [
  "Europe/London",
  "Africa/Cairo",
  "Asia/Dubai",
  "Asia/Riyadh",
  "Europe/Paris",
  "America/New_York",
  "Asia/Kuala_Lumpur",
];

const pad = (value: number) => String(value).padStart(2, "0");

/** Start times on the slot grid between 07:00 and 22:00. */
function gridTimes(step: number) {
  const times: string[] = [];
  for (let minute = 7 * 60; minute < 22 * 60; minute += step) {
    times.push(`${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`);
  }
  return times;
}

const sectionTitle = "text-lg font-bold text-cream";
const hint = "mt-1 text-sm text-neutral-400";

export function AvailabilityEditor({
  initial,
  ready,
  email,
  google,
}: {
  initial: BookingSettings;
  ready: boolean;
  email: boolean;
  google: boolean;
}) {
  const [settings, setSettings] = useState(initial);
  const [newDay, setNewDay] = useState("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [saving, startSaving] = useTransition();
  const [testing, startTesting] = useTransition();

  const set = <K extends keyof BookingSettings>(key: K, value: BookingSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
    setResult(null);
  };

  const times = useMemo(() => {
    const extra = Object.values(settings.weekly).flat();
    return [...new Set([...gridTimes(settings.slotMinutes), ...extra])].sort();
  }, [settings.slotMinutes, settings.weekly]);

  const dayTimes = (day: number) => settings.weekly[String(day)] ?? [];
  const setDay = (day: number, list: string[]) => {
    const weekly = { ...settings.weekly };
    if (list.length > 0) weekly[String(day)] = [...new Set(list)].sort();
    else delete weekly[String(day)];
    set("weekly", weekly);
  };
  const toggle = (day: number, time: string) => {
    const list = dayTimes(day);
    setDay(day, list.includes(time) ? list.filter((item) => item !== time) : [...list, time]);
  };
  const copyToOpenDays = (day: number) => {
    const source = dayTimes(day);
    const weekly: Record<string, string[]> = {};
    for (let other = 0; other < 7; other += 1) {
      if (other === day || dayTimes(other).length > 0) weekly[String(other)] = [...source];
    }
    set("weekly", weekly);
  };

  const weeklyCount = Object.values(settings.weekly).reduce((sum, list) => sum + list.length, 0);

  return (
    <div className="space-y-6 pb-4">
      {!ready ? (
        <p className="rounded-2xl border border-yellow/40 bg-yellow/10 px-5 py-4 text-sm text-yellow">
          One step left: run <b>supabase/migrations/20261121000002_bookings.sql</b> in the
          Supabase SQL Editor. Until then the booking form uses the times shown here
          as defaults, and saving will not work.
        </p>
      ) : null}

      <section className={cardPad}>
        <h2 className={sectionTitle}>Connections</h2>
        <p className={hint}>What happens automatically when someone books.</p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          <Status
            on={email}
            title="Emails"
            onText="Confirmation emails go to the visitor and the consultant."
            offText="Add RESEND_API_KEY and EMAIL_FROM in Vercel to send emails."
          />
          <Status
            on={google}
            title="Google Meet"
            onText="Each booking gets a calendar event with a Meet link."
            offText="Add the GOOGLE_* keys in Vercel to create Meet links."
          />
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={btnGhost}
            disabled={testing || !email}
            onClick={() =>
              startTesting(async () => setResult(await sendTestEmail(settings.consultantEmail)))
            }
          >
            {testing ? "Sending…" : "Send a test email to the consultants"}
          </button>
        </div>
      </section>

      <section className={cardPad}>
        <h2 className={sectionTitle}>Who consults</h2>
        <p className={hint}>
          These people get the booking details, then the Google Meet link. For more than one email, separate them with commas.
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className={label}>
            Name
            <input
              className={input}
              value={settings.consultantName}
              placeholder="e.g. Abdo"
              onChange={(event) => set("consultantName", event.target.value)}
            />
          </label>
          <label className={label}>
            Emails
            <input
              className={input}
              type="text"
              inputMode="email"
              autoComplete="off"
              value={settings.consultantEmail}
              placeholder="consultant@taamworks.com, partner@taamworks.com"
              onChange={(event) => set("consultantEmail", event.target.value)}
            />
          </label>
        </div>
      </section>

      <section className={cardPad}>
        <h2 className={sectionTitle}>Meetings</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <label className={label}>
            Time zone
            <select
              className={input}
              value={settings.timezone}
              onChange={(event) => set("timezone", event.target.value)}
            >
              {[...new Set([settings.timezone, ...ZONES])].map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Meeting length
            <select
              className={input}
              value={settings.slotMinutes}
              onChange={(event) => set("slotMinutes", Number(event.target.value))}
            >
              {[...new Set([settings.slotMinutes, ...LENGTHS])].sort((a, b) => a - b).map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Minimum notice (hours)
            <input
              className={input}
              type="number"
              min={0}
              max={720}
              value={settings.minNoticeHours}
              onChange={(event) => set("minNoticeHours", Math.max(0, Math.round(Number(event.target.value) || 0)))}
            />
          </label>
          <label className={label}>
            Bookable up to (days ahead)
            <input
              className={input}
              type="number"
              min={1}
              max={365}
              value={settings.maxDaysAhead}
              onChange={(event) => set("maxDaysAhead", Math.max(1, Math.round(Number(event.target.value) || 1)))}
            />
          </label>
        </div>
      </section>

      <section className={cardPad}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className={sectionTitle}>Weekly available times</h2>
            <p className={hint}>
              Tap a time to open or close it. Each time is the start of a {settings.slotMinutes}-minute
              meeting. {weeklyCount} slots a week.
            </p>
          </div>
        </div>
        <div className="mt-5 space-y-4">
          {DAYS.map((name, day) => {
            const list = dayTimes(day);
            return (
              <div key={name} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-cream">
                    {name}{" "}
                    <span className="text-sm font-normal text-neutral-500">
                      {list.length > 0 ? `${list.length} times` : "Closed"}
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={btnSmall}
                      disabled={list.length === 0}
                      onClick={() => copyToOpenDays(day)}
                      title="Use these times on every open day"
                    >
                      Copy to open days
                    </button>
                    <button
                      type="button"
                      className={btnSmall}
                      onClick={() => setDay(day, list.length > 0 ? [] : times.filter((time) => time >= "10:00" && time < "17:00"))}
                    >
                      {list.length > 0 ? "Close day" : "Open 10:00–17:00"}
                    </button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {times.map((time) => {
                    const on = list.includes(time);
                    return (
                      <button
                        key={time}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(day, time)}
                        className={`rounded-full px-2.5 py-1 text-xs tabular-nums transition ${
                          on
                            ? "bg-yellow font-bold text-black"
                            : "border border-white/10 text-neutral-500 hover:border-white/40 hover:text-neutral-200"
                        }`}
                      >
                        {time}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className={cardPad}>
        <h2 className={sectionTitle}>Days off</h2>
        <p className={hint}>No bookings on these dates (holidays, travel).</p>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <label className={label}>
            Date
            <input
              className={input}
              type="date"
              value={newDay}
              onChange={(event) => setNewDay(event.target.value)}
            />
          </label>
          <button
            type="button"
            className={btnGhost}
            disabled={!newDay || settings.blockedDates.includes(newDay)}
            onClick={() => {
              set("blockedDates", [...settings.blockedDates, newDay].sort());
              setNewDay("");
            }}
          >
            Add day off
          </button>
        </div>
        {settings.blockedDates.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {settings.blockedDates.map((date) => (
              <li key={date} className="flex items-center gap-2 rounded-full border border-white/12 py-1 pl-3 pr-1 text-sm text-neutral-200">
                {new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                <button
                  type="button"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-400 hover:bg-white/10 hover:text-cream"
                  aria-label={`Remove ${date}`}
                  onClick={() => set("blockedDates", settings.blockedDates.filter((item) => item !== date))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#141414]/95 px-5 py-4 shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur">
        <button
          type="button"
          className={btnPrimary}
          disabled={saving}
          onClick={() => startSaving(async () => setResult(await saveAvailability(settings)))}
        >
          {saving ? "Saving…" : "Save availability"}
        </button>
        {result ? (
          <p role="status" className={`text-sm ${result.ok ? "text-emerald-300" : "text-red-300"}`}>
            {result.ok ? result.message : result.error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function Status({
  on,
  title,
  onText,
  offText,
}: {
  on: boolean;
  title: string;
  onText: string;
  offText: string;
}) {
  return (
    <li className="flex gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
      <span
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${on ? "bg-emerald-400" : "bg-neutral-600"}`}
        aria-hidden="true"
      />
      <span>
        <span className="block font-bold text-cream">
          {title} <span className={`text-xs font-normal ${on ? "text-emerald-300" : "text-neutral-500"}`}>{on ? "connected" : "not connected"}</span>
        </span>
        <span className="mt-0.5 block text-sm text-neutral-400">{on ? onText : offText}</span>
      </span>
    </li>
  );
}
