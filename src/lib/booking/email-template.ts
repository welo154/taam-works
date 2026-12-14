import { getSiteUrl } from "@/lib/site-url";

/**
 * TAAM Works booking emails, in the look of the studio's sign-in page: a
 * bold coloured header with the brand circles, then a black panel.
 * Designed on the "TAAM booking emails" canvas.
 *
 * Built for email apps, not browsers: tables, inline styles, web-safe
 * fonts, and the header circles baked into a background image
 * (public/email/hero-*.png). Where an app ignores that image (Outlook on
 * Windows) the header falls back to its flat colour.
 */

export type EmailRow = { label: string; value: string; href?: string };

type Hero = "visitor" | "details" | "meet";

const HEROES: Record<Hero, { bg: string; height: number; ink: string; eyebrow: string; mark: string }> = {
  visitor: { bg: "#F5E600", height: 440, ink: "#000000", eyebrow: "#000000", mark: "mark-dark.png" },
  details: { bg: "#FF7DFF", height: 400, ink: "#000000", eyebrow: "#000000", mark: "mark-dark.png" },
  meet: { bg: "#000000", height: 440, ink: "#FBF5D5", eyebrow: "#F5E600", mark: "mark-light.png" },
};

const FONT = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const CREAM = "#FBF5D5";
const YELLOW = "#F5E600";
const MUTED = "#A8A294";
const LINE = "#2E2E2E";

export const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export type TaamEmail = {
  /** Shown in the inbox list next to the subject. */
  preheader: string;
  hero: Hero;
  eyebrow: string;
  /** Two short words, set huge: ["YOU’RE", "BOOKED."] */
  headline: [string, string];
  intro: string;
  /** The date block. "card": outlined; "bar": solid yellow. */
  when?: {
    day: string;
    time: string;
    zone: string;
    style: "card" | "bar";
    footer?: EmailRow;
  };
  rows?: EmailRow[];
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
  /** Small line under the buttons, e.g. the Meet address. */
  linkNote?: string;
  outro?: string;
};

const label = (text: string, color = MUTED) =>
  `<span style="font:700 12px/1.2 ${FONT};letter-spacing:2.4px;color:${color};text-transform:uppercase">${escapeHtml(text)}</span>`;

const value = (row: EmailRow) =>
  row.href
    ? `<a href="${escapeHtml(row.href)}" style="font:400 16px/1.4 ${FONT};color:${YELLOW};text-decoration:none">${escapeHtml(row.value)}</a>`
    : `<span style="font:400 16px/1.4 ${FONT};color:${CREAM}">${escapeHtml(row.value)}</span>`;

const rowHtml = (row: EmailRow, last = false) => `
<tr>
  <td style="padding:14px 0;${last ? "" : `border-bottom:1px solid ${LINE};`}vertical-align:top" width="40%">${label(row.label)}</td>
  <td style="padding:14px 0;${last ? "" : `border-bottom:1px solid ${LINE};`}text-align:right;vertical-align:top">${value(row)}</td>
</tr>`;

function whenHtml(when: NonNullable<TaamEmail["when"]>) {
  if (when.style === "bar") {
    return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${YELLOW}" style="background:${YELLOW};border-radius:28px">
  <tr>
    <td style="padding:24px 28px;vertical-align:bottom">
      ${label("When", "#000000")}<br>
      <span class="big" style="font:800 40px/1.05 ${FONT};letter-spacing:-1.5px;color:#000000">${escapeHtml(when.day)}</span>
    </td>
    <td style="padding:24px 28px;text-align:right;vertical-align:bottom">
      <span style="font:800 28px/1 ${FONT};letter-spacing:-0.5px;color:#000000">${escapeHtml(when.time)}</span><br>
      <span style="font:700 13px/1.6 ${FONT};color:#000000">${escapeHtml(when.zone)}</span>
    </td>
  </tr>
</table>`;
  }
  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:28px">
  <tr><td style="padding:28px 28px 8px">
    ${label("When")}<br>
    <div class="big" style="font:800 52px/1.05 ${FONT};letter-spacing:-2px;color:${CREAM};padding-top:6px">${escapeHtml(when.day)}</div>
    <div style="font:700 30px/1.2 ${FONT};letter-spacing:-0.5px;color:${YELLOW}">${escapeHtml(when.time)}</div>
    <div style="font:400 14px/1.6 ${FONT};color:${MUTED}">${escapeHtml(when.zone)}</div>
  </td></tr>
  ${
    when.footer
      ? `<tr><td style="padding:0 28px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${LINE};margin-top:12px">${rowHtml(when.footer, true)}</table></td></tr>`
      : `<tr><td style="padding:0 0 20px"></td></tr>`
  }
</table>`;
}

const button = (link: { label: string; href: string }, primary: boolean) => `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  <tr><td align="center" bgcolor="${primary ? YELLOW : "#000000"}" style="border-radius:999px;${primary ? `background:${YELLOW}` : `border:1px solid ${CREAM}`}">
    <a href="${escapeHtml(link.href)}" style="display:block;padding:${primary ? "21px" : "18px"} 24px;font:${primary ? 800 : 700} ${primary ? 19 : 16}px/1.1 ${FONT};color:${primary ? "#000000" : CREAM};text-decoration:none">${escapeHtml(link.label)}${primary ? " &rarr;" : ""}</a>
  </td></tr>
</table>`;

export function taamEmail(email: TaamEmail & { subject: string }) {
  const site = getSiteUrl();
  const hero = HEROES[email.hero];
  const heroImage = `${site}/email/hero-${email.hero}.png`;
  // Space between the logo and the headline, so the headline sits at the
  // bottom of the coloured header like the sign-in page.
  const gap = Math.max(40, hero.height - 80 - 44 - 210);
  const space = (px: number) => `<tr><td style="height:${px}px;line-height:${px}px;font-size:0">&nbsp;</td></tr>`;

  const parts: string[] = [];
  parts.push(`<tr><td style="font:400 18px/1.5 ${FONT};color:${CREAM}">${escapeHtml(email.intro)}</td></tr>`);
  if (email.when) parts.push(space(28), `<tr><td>${whenHtml(email.when)}</td></tr>`);
  if (email.rows?.length) {
    parts.push(
      space(16),
      `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${email.rows
        .map((row, index) => rowHtml(row, index === email.rows!.length - 1))
        .join("")}</table></td></tr>`,
    );
  }
  if (email.primary) parts.push(space(28), `<tr><td>${button(email.primary, true)}</td></tr>`);
  if (email.secondary) parts.push(space(12), `<tr><td>${button(email.secondary, false)}</td></tr>`);
  if (email.linkNote) {
    parts.push(
      space(12),
      `<tr><td align="center" style="font:400 13px/1.5 ${FONT};color:${MUTED}">${escapeHtml(email.linkNote)}</td></tr>`,
    );
  }
  if (email.outro) {
    parts.push(space(28), `<tr><td style="font:400 14px/1.6 ${FONT};color:${MUTED}">${escapeHtml(email.outro)}</td></tr>`);
  }

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark light">
<meta name="supported-color-schemes" content="dark light">
<title>${escapeHtml(email.subject)}</title>
<style>
  @media (max-width: 520px) {
    .h1 { font-size: 64px !important; letter-spacing: -3px !important; }
    .big { font-size: 40px !important; }
    .pad { padding-left: 24px !important; padding-right: 24px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#000000">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(email.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#000000" style="background:#000000">
<tr><td align="center" style="padding:0">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#000000">
  <tr>
    <td class="pad" background="${heroImage}" bgcolor="${hero.bg}" style="background:${hero.bg} url('${heroImage}') no-repeat right top;background-size:600px ${hero.height}px;padding:40px;vertical-align:top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td>
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td style="vertical-align:middle"><img src="${site}/email/${hero.mark}" width="44" height="44" alt="" style="display:block;border:0"></td>
            <td style="vertical-align:middle;padding-left:14px;font:700 20px/1 ${FONT};letter-spacing:-0.3px;color:${hero.ink}">taamworks</td>
          </tr></table>
        </td></tr>
        ${space(gap)}
        <tr><td style="font:700 12px/1.2 ${FONT};letter-spacing:2.4px;color:${hero.eyebrow};text-transform:uppercase">${escapeHtml(email.eyebrow)}</td></tr>
        ${space(14)}
        <tr><td class="h1" style="font:800 96px/0.86 ${FONT};letter-spacing:-4.5px;color:${hero.ink}">${escapeHtml(email.headline[0])}<br>${escapeHtml(email.headline[1])}</td></tr>
      </table>
    </td>
  </tr>
  <tr>
    <td class="pad" style="padding:40px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        ${parts.join("\n")}
        ${space(36)}
        <tr><td style="border-top:1px solid ${LINE};padding-top:20px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
            <td style="font:400 13px/1.5 ${FONT};color:${MUTED}">Design · Tech · Events · Space &amp; Objects</td>
            <td style="font:400 13px/1.5 ${FONT};color:${MUTED};text-align:right"><a href="${site}" style="color:${MUTED};text-decoration:none">taamworks.com</a></td>
          </tr></table>
        </td></tr>
      </table>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    `${email.headline.join(" ")}`,
    "",
    email.intro,
    ...(email.when
      ? ["", `When: ${email.when.day}, ${email.when.time}`, email.when.zone, ...(email.when.footer ? [`${email.when.footer.label}: ${email.when.footer.value}`] : [])]
      : []),
    ...(email.rows?.length ? ["", ...email.rows.map((row) => `${row.label}: ${row.value}`)] : []),
    ...(email.primary ? ["", `${email.primary.label}: ${email.primary.href}`] : []),
    ...(email.secondary ? [`${email.secondary.label}: ${email.secondary.href}`] : []),
    ...(email.outro ? ["", email.outro] : []),
    "",
    "TAAM Works · taamworks.com",
  ].join("\n");

  return { html, text };
}

/** "TUE 8 DEC" for a YYYY-MM-DD date. */
export function shortDay(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const at = new Date(Date.UTC(year, month - 1, day));
  const weekday = at.toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short" });
  const monthName = at.toLocaleDateString("en-GB", { timeZone: "UTC", month: "short" });
  return `${weekday} ${day} ${monthName}`.toUpperCase();
}
