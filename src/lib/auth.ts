import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";
import { TEMPORARY_AUTH_BYPASS } from "@/lib/auth-config";

type AppUser = { username: string; password: string };

function configuredUsers(): AppUser[] {
  return [
    { username: process.env.APP_USER_1 ?? "", password: process.env.APP_PASSWORD_1 ?? "" },
    { username: process.env.APP_USER_2 ?? "", password: process.env.APP_PASSWORD_2 ?? "" },
    { username: process.env.APP_USER_3 ?? "", password: process.env.APP_PASSWORD_3 ?? "" },
  ].filter((user) => user.username.length > 0 && user.password.length > 0);
}

function sameSecret(candidate: string, expected: string): boolean {
  const candidateHash = createHash("sha256").update(candidate).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(candidateHash, expectedHash);
}

export function authenticateUser(username: string, password: string): string | null {
  const normalizedUsername = username.trim().toLocaleLowerCase("en-US");
  const users = configuredUsers();
  const matched = users.find((user) =>
    user.username.toLocaleLowerCase("en-US") === normalizedUsername
    && sameSecret(password, user.password),
  );
  return matched?.username ?? null;
}

export async function getCurrentUser(): Promise<string | null> {
  if (TEMPORARY_AUTH_BYPASS) return "Temporary Access";
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value)?.username ?? null;
}
