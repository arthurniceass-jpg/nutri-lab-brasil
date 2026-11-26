// Novidades enviadas pelo João (fotos no WhatsApp, 24/11/2026) — produtos que ainda não estavam no site.
// Fotos tratadas em /public/products/<slug>.webp (a 2ª foto, quando existe, vai para a galeria).
// SEM PREÇO: o João não informou valores. Por isso entram com preço 0 e OCULTOS (inativos);
// o dono define o preço no painel e ativa o produto. Estoque inicial = IMPORT_STOCK.
// Textos: só usam o que está nas embalagens das fotos e na conversa; números de nutrição ficam no rótulo.
import type { CatalogoItem } from "./catalogo-relampago";

const AVISO =
  "Imagem ilustrativa. As informações nutricionais, os ingredientes e os alérgenos constam no rótulo do fabricante. Suplemento alimentar não substitui uma alimentação equilibrada e variada; consulte um nutricionista ou médico antes de usar.";

const USO_WHEY =
  "Misture a porção indicada no rótulo em água ou leite, em um shaker, e consuma após o treino ou ao longo do dia, conforme a orientação do seu nutricionista.";
const USO_CREATINA =
  "Misture a porção indicada no rótulo em água ou suco e consuma diariamente. A regularidade do consumo é mais importante que o horário.";
const USO_PRE =
  "Misture a porção indicada no rótulo em água, normalmente de 20 a 30 minutos antes do treino. Costuma conter estimulantes: evite o consumo à noite e não exceda a porção do rótulo.";

const d = (...paragraphs: string[]) => paragraphs.join("\n\n");

export type NovidadeItem = CatalogoItem & { gallery?: string[] };

export const CATALOGO_NOVIDADES: NovidadeItem[] = [
  // WHEY
  {
    slug: "whey-100-double-tasty-max-titanium-900g",
    name: "100% Whey Double Tasty Max Titanium",
    weight: "900 g",
    flavor: "Baunilha e Morango",
    category: "PROTEINAS",
    priceCents: 0,
    gallery: ["/products/whey-100-double-tasty-max-titanium-900g-2.webp"],
    usage: USO_WHEY,
    description: d(
      "O 100% Whey Double Tasty, da Max Titanium, é um suplemento proteico em pó no pote de 900 g, disponível nos sabores Baunilha e Morango.",
      "A linha Double Tasty foi pensada para quem quer complementar a ingestão de proteínas sem abrir mão do sabor. Segundo a embalagem, cada porção traz 20 g de proteína, é feita com matéria-prima de alta qualidade e não contém glúten.",
      AVISO,
    ),
  },
  {
    slug: "whey-100-max-titanium-900g",
    name: "100% Whey Max Titanium",
    weight: "900 g",
    flavor: "Baunilha",
    category: "PROTEINAS",
    priceCents: 0,
    usage: USO_WHEY,
    description: d(
      "O 100% Whey, da Max Titanium, é um suplemento proteico em pó no pote de 900 g, no sabor Baunilha.",
      "Um dos wheys mais conhecidos do Brasil. Segundo a embalagem, cada porção traz 21 g de proteína, com alta quantidade de aminoácidos, e não contém glúten. Uma forma prática de complementar a alimentação no pós-treino ou ao longo do dia.",
      AVISO,
    ),
  },
  {
    slug: "whey-protein-80-growth-1kg",
    name: "Whey Protein 80% Growth",
    weight: "1 kg",
    flavor: "Chocolate, Morango, Doce de leite e Cookies and cream",
    category: "PROTEINAS",
    priceCents: 0,
    usage: USO_WHEY,
    description: d(
      "O Whey Protein 80%, da Growth Supplements, é um suplemento alimentar em pó no pacote de 1 kg, disponível nos sabores Chocolate, Morango, Doce de leite e Cookies and cream.",
      "O concentrado com 80% de proteína é uma das opções de melhor custo-benefício para complementar a ingestão diária de proteínas. A embalagem destaca 5,2 g de BCAAs por porção. Confirme o sabor desejado ao finalizar o pedido.",
      AVISO,
    ),
  },
  {
    slug: "beef-protein-nutrata-900g",
    name: "Nutra Beef Protein Nutrata",
    weight: "900 g",
    flavor: "Frutas cítricas",
    category: "PROTEINAS",
    priceCents: 0,
    usage:
      "Misture a porção indicada no rótulo em água gelada, em um shaker, e consuma após o treino ou ao longo do dia, conforme a orientação do seu nutricionista.",
    description: d(
      "O Nutra Beef Protein, da Nutrata, é uma proteína da carne hidrolisada em pó, no pote de 900 g e no sabor Frutas cítricas.",
      "Uma alternativa ao whey para quem evita derivados do leite: segundo a embalagem, traz 30 g de proteína por porção e é zero lactose. Por ser hidrolisada, combina bem com água e tem sabor refrescante.",
      AVISO,
    ),
  },
  {
    slug: "iso-protein-blend-probiotica-900g",
    name: "ISO Protein Blend Probiótica",
    weight: "900 g",
    flavor: "Cookies and cream",
    category: "PROTEINAS",
    priceCents: 0,
    usage: USO_WHEY,
    description: d(
      "O ISO Protein Blend, da Probiótica, é um suplemento proteico em pó no pote de 900 g, no sabor Cookies and cream.",
      "A versão blend combina proteína isolada com outras fontes de proteína em uma só fórmula, uma forma prática de complementar a ingestão diária de quem treina. A composição exata está no rótulo.",
      AVISO,
    ),
  },
  {
    slug: "hiper-whey-100-probiotica-900g",
    name: "Hiper 100% Whey Probiótica",
    weight: "900 g",
    flavor: "Baunilha",
    category: "PROTEINAS",
    priceCents: 0,
    usage: USO_WHEY,
    description: d(
      "O Hiper 100% Whey, da Probiótica, é um suplemento proteico em pó no pote de 900 g, no sabor Baunilha.",
      "Feito com proteína do soro do leite, é uma opção prática para o pós-treino ou para completar a meta diária de proteínas entre as refeições. As informações de porção estão no rótulo.",
      AVISO,
    ),
  },

  // CREATINA
  {
    slug: "creatine-max-titanium-300g",
    name: "Creatine Max Titanium",
    weight: "300 g",
    flavor: null,
    category: "CREATINA",
    priceCents: 0,
    usage: USO_CREATINA,
    description: d(
      "A Creatine, da Max Titanium, é creatina monohidratada em pó, no pote de 300 g.",
      "A creatina é um dos suplementos mais estudados do esporte, conhecida por apoiar a força e o desempenho em exercícios de alta intensidade. Segundo a embalagem, não contém glúten.",
      AVISO,
    ),
  },
  {
    slug: "creatine-max-titanium-7belo-300g",
    name: "Creatine Max Titanium 7Belo",
    weight: "300 g",
    flavor: "Framboesa",
    category: "CREATINA",
    priceCents: 0,
    usage: USO_CREATINA,
    description: d(
      "A Creatine 7Belo é uma edição especial da Max Titanium: creatina monohidratada em pó no pote de 300 g, com sabor artificial de framboesa, inspirado na bala 7Belo.",
      "Para quem quer tomar a creatina de todo dia com sabor. Segundo a embalagem, tem 0 g de carboidratos por porção.",
      AVISO,
    ),
  },
  {
    slug: "creatine-dark-lab-300g",
    name: "Creatine Dark Lab",
    weight: "300 g",
    flavor: null,
    category: "CREATINA",
    priceCents: 0,
    usage: USO_CREATINA,
    description: d(
      "A Pure Creatine, da Dark Lab, é creatina em pó no pote de 300 g.",
      "A creatina é um dos suplementos mais estudados do esporte, conhecida por apoiar a força e o desempenho em exercícios de alta intensidade. Misture com água ou suco e mantenha o uso diário.",
      AVISO,
    ),
  },
  {
    slug: "creatina-probiotica-300g",
    name: "Creatina Probiótica",
    weight: "300 g",
    flavor: null,
    category: "CREATINA",
    priceCents: 0,
    usage: USO_CREATINA,
    description: d(
      "A Creatina da Probiótica é creatina monohidratada em pó, no pote de 300 g.",
      "A creatina é um dos suplementos mais estudados do esporte, conhecida por apoiar a força e o desempenho em exercícios de alta intensidade. Sem sabor, combina com água, suco ou com o seu shake.",
      AVISO,
    ),
  },
  {
    slug: "creatina-dux-300g",
    name: "Creatina DUX",
    weight: "300 g",
    flavor: null,
    category: "CREATINA",
    priceCents: 0,
    usage: USO_CREATINA,
    description: d(
      "A Creatina da DUX Human Health é creatina 100% monohidratada em pó, sem sabor, no pote de 300 g.",
      "A embalagem destaca alta pureza. A creatina é um dos suplementos mais estudados do esporte, conhecida por apoiar a força e o desempenho em exercícios de alta intensidade.",
      AVISO,
    ),
  },
  {
    slug: "creatin-up-nutrata-300g",
    name: "Creatin Up Nutrata",
    weight: "300 g",
    flavor: null,
    category: "CREATINA",
    priceCents: 0,
    usage: USO_CREATINA,
    description: d(
      "A Creatin Up, da Nutrata, é creatina 100% monohidratada em pó, sabor neutro, no pote de 300 g.",
      "Segundo a embalagem, é micronizada (200 mesh), o que ajuda a dissolver melhor na água. A creatina é conhecida por apoiar a força e o desempenho em exercícios de alta intensidade.",
      AVISO,
    ),
  },

  // PRÉ-TREINO
  {
    slug: "pre-treino-panic-adaptogen-150g",
    name: "Pré-treino Panic Adaptogen",
    weight: "150 g",
    flavor: "Maçã verde",
    category: "PRE_TREINO",
    priceCents: 0,
    usage: USO_PRE,
    description: d(
      "O Panic, da Adaptogen, é um pré-treino em pó no pote de 150 g, no sabor Maçã verde.",
      "Com sabor reformulado e creatina adicionada, segundo a embalagem. Pensado para dar energia e foco ao treino. Confira os estimulantes e a porção no rótulo.",
      AVISO,
    ),
  },
  {
    slug: "pre-night-bodyaction-200g",
    name: "Pre-Night BodyAction",
    weight: "200 g",
    flavor: "Uva e Morango",
    category: "PRE_TREINO",
    priceCents: 0,
    gallery: ["/products/pre-night-bodyaction-200g-2.webp"],
    usage:
      "Misture a porção indicada no rótulo em água, de 20 a 30 minutos antes do treino. Por ser um pré-treino noturno, é indicado para quem treina à noite; siga a porção do rótulo.",
    description: d(
      "O Pre-Night, da BodyAction, é um pré-treino noturno em pó no pote de 200 g, nos sabores Uva e Morango.",
      "Feito para quem treina à noite. Segundo a embalagem, traz 2.000 mg de beta-alanina, arginina, CoQ10 e o complexo Mental Focus, e é adoçado com stevia.",
      AVISO,
    ),
  },
];
