import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import {
  comparePassword,
  createCustomerSession,
  setCustomerCookie,
} from "@/server/auth/customer";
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

  const normalized = String(email).trim().toLowerCase();

  // 3 erros seguidos bloqueiam por 15 minutos
  const key = attemptKey("cliente", normalized, req);
  const wait = await lockedMinutes(key);
  if (wait) {
    return NextResponse.json({ error: lockedResponseMessage(wait) }, { status: 429 });
  }

  const customer = await prisma.customer.findUnique({
    where: { email: normalized },
  });

  // Mensagem generica para não revelar se o email existe
  if (!customer || !(await comparePassword(String(password), customer.passwordHash))) {
    const locked = await registerFailure(key);
    if (locked) {
      return NextResponse.json({ error: lockedResponseMessage(locked) }, { status: 429 });
    }
    return NextResponse.json(
      { error: "Email ou senha incorretos." },
      { status: 401 },
    );
  }

  await clearFailures(key);
  const token = await createCustomerSession(customer);
  await setCustomerCookie(token);

  return NextResponse.json({ ok: true });
}
