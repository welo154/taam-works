#!/usr/bin/env node
/**
 * One-time helper: lets the Google account that hosts the consultations
 * approve TAAM Works to create Calendar events with Google Meet links, and
 * prints the GOOGLE_REFRESH_TOKEN to put in Vercel.
 *
 *   GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... node scripts/google-refresh-token.mjs
 *
 * The OAuth client must be a "Desktop app" client in Google Cloud Console.
 * Nothing is stored; the token is only printed in your own terminal.
 */
import http from "node:http";
import { randomBytes } from "node:crypto";

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET first.");
  process.exit(1);
}

const PORT = 53682;
const redirectUri = `http://127.0.0.1:${PORT}/callback`;
const state = randomBytes(16).toString("hex");
const scope = "https://www.googleapis.com/auth/calendar.events";

const consent = new URL("https://accounts.google.com/o/oauth2/v2/auth");
consent.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirectUri,
  response_type: "code",
  scope,
  access_type: "offline",
  prompt: "consent",
  state,
}).toString();

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", redirectUri);
  if (url.pathname !== "/callback") {
    response.writeHead(404).end();
    return;
  }
  const finish = (message) => {
    response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(message);
    server.close();
  };
  if (url.searchParams.get("state") !== state) {
    finish("State did not match. Run the script again.");
    return;
  }
  const code = url.searchParams.get("code");
  if (!code) {
    finish(`Google did not approve: ${url.searchParams.get("error") ?? "unknown error"}`);
    return;
  }
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  }).then((reply) => reply.json());
  if (!token.refresh_token) {
    finish(`No refresh token returned: ${JSON.stringify(token)}`);
    return;
  }
  console.log("\nGOOGLE_REFRESH_TOKEN=" + token.refresh_token + "\n");
  console.log("Add it in Vercel → Settings → Environment Variables (Production), then redeploy.");
  finish("Done. Go back to the terminal to copy GOOGLE_REFRESH_TOKEN. You can close this tab.");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("Open this link, sign in with the Google account that hosts the meetings, and approve:\n");
  console.log(consent.toString() + "\n");
});
