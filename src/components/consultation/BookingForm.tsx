"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { DateField, SelectField } from "@/components/consultation/BookingPickers";
import { contact, serviceGroups } from "@/content/site";

const TIMES = [
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
];

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

type Errors = Partial<Record<"date" | "time" | "service" | "name" | "email" | "phone", string>>;

type Slots = {
  days: Record<string, string[]>;
  zoneName: string;
  zoneLabel: string;
};

export function BookingForm({ sourcePage }: { sourcePage: string }) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [service, setService] = useState("");
  // Name, email and phone are read from the form on submit rather than kept
  // in state, so typing never re-renders the form (it stays instant).
  const [sent, setSent] = useState({ name: "", email: "" });
  // Open times from the dashboard; null until loaded (or if loading fails).
  const [slots, setSlots] = useState<Slots | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [general, setGeneral] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  const minDate = useMemo(() => today(), []);

  useEffect(() => {
    let active = true;
    fetch("/api/availability")
      .then((response) => (response.ok ? response.json() : null))
      .then((json: { data?: Slots } | null) => {
        if (active && json?.data) setSlots(json.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const timeOptions = slots ? (date ? (slots.days[date] ?? []) : []) : TIMES;
  const pickDate = (value: string) => {
    setDate(value);
    if (slots && !(slots.days[value] ?? []).includes(time)) setTime("");
  };
  const services = serviceGroups.map((group) => group.title);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setGeneral("");

    const next: Errors = {};
    if (!date) next.date = "Choose a date.";
    if (!time) next.time = "Choose a time.";
    if (!service) next.service = "Choose a service.";
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const name = text("name");
    const email = text("email");
    const phone = text("phone");
    const website = String(form.get("website") ?? "");
    if (!name) next.name = "Add your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.email = "Add your email so we can send the meeting link.";
    }
    if (!/^[+\d][\d\s().-]{6,}$/.test(phone)) {
      next.phone = "Add a phone number.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setPending(true);
    try {
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          serviceInterest: service,
          preferredDate: date,
          preferredTime: time,
          sourcePage,
          website,
        }),
      });
      if (!response.ok) {
        const json = (await response.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        if (response.status === 409) {
          // Someone took that slot: refresh the open times.
          setTime("");
          fetch("/api/availability", { cache: "no-store" })
            .then((again) => (again.ok ? again.json() : null))
            .then((fresh: { data?: Slots } | null) => fresh?.data && setSlots(fresh.data))
            .catch(() => undefined);
        }
        setGeneral(
          response.status === 429
            ? "Too many requests. Please wait before trying again."
            : (json.error?.message ?? "Unable to send the request right now."),
        );
        return;
      }
      setSent({ name, email });
      setDone(true);
    } catch {
      setGeneral("Unable to send the request right now.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <p className="booking-done" role="status">
        Thank you, {sent.name.split(" ")[0]}. Your consultation is booked —
        we have sent the details and the Google Meet link to {sent.email}.
      </p>
    );
  }

  const firstError = Object.values(errors)[0];

  return (
    <form onSubmit={onSubmit} noValidate className="booking-form">
      <div className="booking-row booking-row-3">
        <DateField
          label="DATE"
          value={date}
          min={minDate}
          isOpen={slots ? (day) => Boolean(slots.days[day]) : undefined}
          invalid={Boolean(errors.date)}
          onChange={pickDate}
        />
        <SelectField
          label="TIME"
          value={time}
          options={timeOptions}
          invalid={Boolean(errors.time)}
          onChange={setTime}
          emptyText={date ? "No times left on this day." : "Choose a date first."}
        />
        <SelectField
          label="SERVICE"
          value={service}
          options={services}
          invalid={Boolean(errors.service)}
          onChange={setService}
        />
      </div>

      <div className="booking-row booking-row-3 booking-row-contact">
        <label className={`booking-field${errors.name ? " is-invalid" : ""}`}>
          <span className="sr-only">Name</span>
          <input
            type="text"
            name="name"
            placeholder="NAME"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
          />
        </label>
        <label className={`booking-field${errors.email ? " is-invalid" : ""}`}>
          <span className="sr-only">Email</span>
          <input
            type="email"
            name="email"
            placeholder="EMAIL"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
        </label>
        <label className={`booking-field${errors.phone ? " is-invalid" : ""}`}>
          <span className="sr-only">Phone</span>
          <input
            type="tel"
            name="phone"
            placeholder="PHONE"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
          />
        </label>
      </div>

      <p aria-hidden="true" className="booking-trap">
        <label>
          Website
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
          />
        </label>
      </p>

      {firstError || general ? (
        <p role="alert" className="booking-error">
          {general || firstError}{" "}
          {general ? (
            <a href={`mailto:${contact.email}`}>{contact.email}</a>
          ) : null}
        </p>
      ) : null}

      <button type="submit" disabled={pending} className="booking-submit">
        <span>{pending ? "SENDING…" : "BOOK NOW"}</span>
      </button>
      {slots ? (
        <p className="booking-zone">
          Times are in {slots.zoneName} ({slots.zoneLabel}).
        </p>
      ) : null}
      <p className="booking-note">
        Please provide your information and someone will contact you confirming
        your consultation.
      </p>
    </form>
  );
}
