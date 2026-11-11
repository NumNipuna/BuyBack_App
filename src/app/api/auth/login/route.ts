import { NextResponse } from "next/server";
import { authenticateUser } from "@/lib/auth";
import { createSessionToken, SESSION_COOKIE } from "@/lib/session";

export async function POST(request: Request) {
  let body: { username?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter your username and password." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";
  const authenticatedUser = authenticateUser(username, password);
  if (!authenticatedUser) {
    return NextResponse.json({ error: "Username or password is incorrect." }, { status: 401 });
  }

  const token = createSessionToken(authenticatedUser);
  if (!token) {
    console.error("SESSION_SECRET is missing or too short.");
    return NextResponse.json({ error: "Login is not configured on the server." }, { status: 500 });
  }

  const response = NextResponse.json({ username: authenticatedUser });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    // No maxAge: a session cookie, so closing the browser signs the user out.
  });
  return response;
}
