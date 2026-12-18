import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

// "Comprovante" de quem criou o pedido: cookie assinado com a referência.
// Só quem iniciou o checkout neste navegador pode ver a tela de pagamento
// e (no modo demonstração) confirmar o pagamento simulado.
export const CHECKOUT_COOKIE = "nl_checkout";
const MAX_AGE = 60 * 60 * 2; // 2 horas

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET não configurado");
  return new TextEncoder().encode(value);
}

export async function createCheckoutTicket(reference: string): Promise<string> {
  return new SignJWT({ ref: reference })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
}

export async function ownsCheckout(reference: string): Promise<boolean> {
  const token = (await cookies()).get(CHECKOUT_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.ref === reference;
  } catch {
    return false;
  }
}

export { MAX_AGE as CHECKOUT_TICKET_MAX_AGE };
