import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createSession,
  validateOwner,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/server/auth/owner";
import {
  attemptKey,
  clearFailures,
  lockedMinutes,
  lockedResponseMessage,
  registerFailure,
} from "@/server/services/login-limit";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));

  if (!email || !password) {
    return NextResponse.json(
      { error: "Informe email e senha." },
      { status: 400 },
    );
  }

  // 3 erros seguidos bloqueiam por 15 minutos
  const key = attemptKey("dono", String(email), req);
  const wait = await lockedMinutes(key);
  if (wait) {
    return NextResponse.json({ error: lockedResponseMessage(wait) }, { status: 429 });
  }

  if (!validateOwner(email, password)) {
    const locked = await registerFailure(key);
    if (locked) {
      return NextResponse.json({ error: lockedResponseMessage(locked) }, { status: 429 });
    }
    return NextResponse.json(
      { error: "Credenciais invalidas." },
      { status: 401 },
    );
  }

  await clearFailures(key);
  const token = await createSession(email);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });

  return NextResponse.json({ ok: true });
}

// Logout
export async function DELETE() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  return NextResponse.json({ ok: true });
}
