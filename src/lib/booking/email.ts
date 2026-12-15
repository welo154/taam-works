/**
 * Sends email through Resend (resend.com) over its REST API.
 * Needs RESEND_API_KEY, and EMAIL_FROM on a domain verified in Resend.
 */

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export function emailFrom() {
  return process.env.EMAIL_FROM || "TAAM Works <hello@taamworks.com>";
}

export type Email = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
};

export async function sendEmail(email: Email) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email is not connected (RESEND_API_KEY is missing).");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: emailFrom(),
      to: Array.isArray(email.to) ? email.to : [email.to],
      subject: email.subject,
      html: email.html,
      text: email.text,
      ...(email.replyTo ? { reply_to: email.replyTo } : {}),
    }),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend refused the email (${response.status}): ${detail.slice(0, 300)}`);
  }
  return (await response.json()) as { id: string };
}
