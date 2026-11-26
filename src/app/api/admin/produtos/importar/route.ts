import { NextResponse } from "next/server";
import { prisma } from "@/server/db/prisma";
import { getSession } from "@/server/auth/owner";
import {
  CATALOGO_RELAMPAGO,
  IMPORT_COST_CENTS,
  IMPORT_STOCK,
} from "@/server/data/catalogo-relampago";
import { CATALOGO_NOVIDADES, type NovidadeItem } from "@/server/data/catalogo-novidades";

// Importa o Catálogo Relâmpago (pré-venda) e as novidades enviadas depois. Só o proprietário.
// Produto sem preço (novidades) entra OCULTO; ganha vitrine quando o dono define o preço em /admin/precos.
// Idempotente: produto que já existe (mesmo slug) só tem texto (descrição e modo de uso)
// e foto atualizados — custo, estoque e preço que você editou no painel NUNCA são tocados.
export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let created = 0;
  let updated = 0;

  const items: NovidadeItem[] = [...CATALOGO_RELAMPAGO, ...CATALOGO_NOVIDADES];
  for (const item of items) {
    const gallery = item.gallery ?? [];
    const exists = await prisma.product.findUnique({ where: { slug: item.slug } });
    if (exists) {
      await prisma.product.update({
        where: { slug: item.slug },
        data: {
          description: item.description,
          usage: item.usage,
          image: `/products/${item.slug}.webp`,
          ...(gallery.length ? { images: gallery } : {}),
          weight: item.weight,
          flavor: item.flavor,
          name: item.name,
        },
      });
      updated += 1;
      continue;
    }
    await prisma.product.create({
      data: {
        slug: item.slug,
        name: item.name,
        description: item.description,
        usage: item.usage,
        priceCents: item.priceCents,
        costCents: IMPORT_COST_CENTS,
        stock: IMPORT_STOCK,
        category: item.category,
        image: `/products/${item.slug}.webp`,
        images: gallery,
        weight: item.weight,
        flavor: item.flavor,
        featured: false,
        active: item.priceCents > 0,
      },
    });
    created += 1;
  }

  return NextResponse.json({ ok: true, created, updated, total: items.length });
}
