import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "buyback_session";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

type SessionData = { username: string; expiresAt: number };

function isConfiguredUser(username: string): boolean {
  return [process.env.APP_USER_1, process.env.APP_USER_2, process.env.APP_USER_3].some((user) => user === username);
}

export function createSessionToken(username: string): string | null {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) return null;

  const payload: SessionData = {
    username,
    expiresAt: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string | undefined): SessionData | null {
  const secret = process.env.SESSION_SECRET;
  if (!token || !secret || secret.length < 32) return null;

  const [encodedPayload, signature, extra] = token.split(".");
  if (!encodedPayload || !signature || extra !== undefined) return null;

  const expected = createHmac("sha256", secret).update(encodedPayload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;

  try {
    const data = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as Partial<SessionData>;
    if (typeof data.username !== "string" || typeof data.expiresAt !== "number" || data.expiresAt <= Date.now() || !isConfiguredUser(data.username)) return null;
    return { username: data.username, expiresAt: data.expiresAt };
  } catch {
    return null;
  }
}
