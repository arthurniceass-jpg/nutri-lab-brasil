import { prisma } from "@/server/db/prisma";
import { PriceBoard } from "@/components/admin/price-board";

export const dynamic = "force-dynamic";

// Preços rápidos: produtos à venda + os que ainda estão sem preço (ocultos).
// Inativos COM preço são produtos removidos da loja e ficam de fora.
export default async function PrecosPage() {
  const products = await prisma.product.findMany({
    where: { OR: [{ active: true }, { priceCents: { lte: 0 } }] },
    orderBy: [{ priceCents: "asc" }, { category: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      category: true,
      priceCents: true,
      stock: true,
      active: true,
      image: true,
      weight: true,
      flavor: true,
    },
  });
  return <PriceBoard products={products} />;
}
