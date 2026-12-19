import "server-only";
import { prisma } from "@/server/db/prisma";

// Limite de tentativas: 3 erros seguidos bloqueiam por 15 minutos.
// A chave combina escopo + email + IP: quem erra a senha de outra pessoa
// bloqueia só a si mesmo, sem trancar o dono legítimo da conta.
export const MAX_ATTEMPTS = 3;
const WINDOW_MS = 15 * 60 * 1000; // erros mais antigos que isso não contam
const LOCK_MS = 15 * 60 * 1000;

// Cria a tabela sob demanda (mesma definição do model LoginAttempt no schema),
// para não depender de migração manual no banco de produção.
let ready: Promise<unknown> | null = null;
function ensureTable() {
  ready ??= prisma
    .$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS "LoginAttempt" (
        "key" TEXT NOT NULL,
        "failures" INTEGER NOT NULL DEFAULT 0,
        "lockedUntil" TIMESTAMP(3),
        "updatedAt" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("key")
      )`,
    )
    .catch((err) => {
      ready = null; // tenta de novo na próxima chamada
      throw err;
    });
  return ready;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] || req.headers.get("x-real-ip") || "local").trim();
}

export function attemptKey(scope: string, email: string, req: Request) {
  return `${scope}:${String(email).trim().toLowerCase()}:${clientIp(req)}`;
}

// Minutos restantes de bloqueio, ou 0 se liberado.
export async function lockedMinutes(key: string): Promise<number> {
  await ensureTable();
  const row = await prisma.loginAttempt.findUnique({ where: { key } });
  const left = row?.lockedUntil ? row.lockedUntil.getTime() - Date.now() : 0;
  return left > 0 ? Math.ceil(left / 60000) : 0;
}

// Registra um erro. Retorna os minutos de bloqueio se este erro atingiu o limite.
export async function registerFailure(key: string): Promise<number> {
  await ensureTable();
  const now = Date.now();
  const row = await prisma.loginAttempt.findUnique({ where: { key } });
  const recent = row && now - row.updatedAt.getTime() < WINDOW_MS && !row.lockedUntil;
  const failures = (recent ? row.failures : 0) + 1;
  const locked = failures >= MAX_ATTEMPTS;
  await prisma.loginAttempt.upsert({
    where: { key },
    create: { key, failures, lockedUntil: locked ? new Date(now + LOCK_MS) : null },
    update: { failures: locked ? 0 : failures, lockedUntil: locked ? new Date(now + LOCK_MS) : null },
  });
  return locked ? Math.ceil(LOCK_MS / 60000) : 0;
}

// Acerto: zera o contador.
export async function clearFailures(key: string) {
  await ensureTable();
  await prisma.loginAttempt.deleteMany({ where: { key } });
}

export function lockedResponseMessage(minutes: number) {
  return `Muitas tentativas. Por segurança, tente de novo em ${minutes} minuto${minutes > 1 ? "s" : ""}.`;
}
