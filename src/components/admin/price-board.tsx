"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check, Loader2, Minus, Plus, Search } from "lucide-react";
import { CATEGORY_LABEL } from "@/shared/categories";
import { cn } from "@/shared/utils";
import type { Category } from "@prisma/client";

type Product = {
  id: string;
  name: string;
  category: Category;
  priceCents: number;
  stock: number;
  active: boolean;
  image: string;
  weight: string | null;
  flavor: string | null;
};

const STEP_CENTS = 100; // − e + andam R$ 1

const toInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
const fromInput = (text: string) => {
  const n = parseFloat(text.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : null;
};

/** Botão que repete enquanto está pressionado (segurar o + sobe rápido). */
function StepButton({ onStep, label, children }: { onStep: () => void; label: string; children: React.ReactNode }) {
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const start = () => {
    onStep();
    let delay = 380;
    const tick = () => {
      onStep();
      delay = Math.max(60, delay * 0.8);
      timer.current = setTimeout(tick, delay);
    };
    timer.current = setTimeout(tick, delay);
  };
  React.useEffect(() => stop, []);
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        start();
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onStep();
        }
      }}
      className="flex w-9 shrink-0 items-center sm:w-10 justify-center text-foreground transition-colors hover:bg-steel hover:text-lime"
    >
      {children}
    </button>
  );
}

function PriceCard({ product, onSaved }: { product: Product; onSaved: () => void }) {
  const [cents, setCents] = React.useState(product.priceCents);
  const [text, setText] = React.useState(toInput(product.priceCents));
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState("");
  const dirty = cents !== product.priceCents;

  // Depois de salvar, o painel recarrega os dados: alinha o valor exibido com o salvo.
  React.useEffect(() => {
    setCents(product.priceCents);
    setText(toInput(product.priceCents));
  }, [product.priceCents]);
  const visible = product.active && product.priceCents > 0;

  const set = (next: number) => {
    const v = Math.max(0, next);
    setCents(v);
    setText(toInput(v));
    setSaved(false);
    setError("");
  };

  async function save() {
    setSaving(true);
    setError("");
    try {
      // Produto que estava sem preço passa a aparecer na loja ao ganhar um preço.
      const activate = cents > 0 && product.priceCents <= 0 && !product.active;
      const res = await fetch(`/api/admin/produtos/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceCents: cents, ...(activate ? { active: true } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Não foi possível salvar.");
        return;
      }
      setSaved(true);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border bg-card transition-colors",
        dirty ? "border-lime" : "border-border",
      )}
    >
      <div className="relative aspect-square bg-white">
        <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 50vw, 240px" className="object-contain p-4" />
        <span
          className={cn(
            "absolute left-2.5 top-2.5 rounded-md border px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider",
            visible ? "border-lime/40 bg-ink/85 text-lime" : "border-warning/40 bg-ink/85 text-warning",
          )}
        >
          {visible ? "Na loja" : "Sem preço"}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <div>
          <p className="line-clamp-2 min-h-[2.5em] text-[13px] font-bold uppercase leading-tight tracking-wide text-foreground">
            {product.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {[product.weight, product.flavor].filter(Boolean).join(" · ") || CATEGORY_LABEL[product.category]}
          </p>
        </div>

        <div className="flex h-11 items-stretch overflow-hidden rounded-lg border border-border bg-steel/40">
          <StepButton label={`Diminuir preço de ${product.name}`} onStep={() => setCents((c) => { const v = Math.max(0, c - STEP_CENTS); setText(toInput(v)); setSaved(false); return v; })}>
            <Minus className="size-4" />
          </StepButton>
          <label className="flex min-w-0 flex-1 items-center justify-center gap-0.5 border-x border-border px-1">
            <span className="hidden font-mono text-xs text-muted-foreground sm:inline">R$</span>
            <input
              inputMode="decimal"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                const v = fromInput(e.target.value);
                if (v !== null) {
                  setCents(v);
                  setSaved(false);
                }
              }}
              onBlur={() => set(cents)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && dirty) save();
              }}
              aria-label={`Preço de ${product.name}`}
              className="w-full min-w-0 max-w-[5.5rem] bg-transparent text-center font-mono text-base font-bold text-foreground focus:text-lime focus:outline-none"
            />
          </label>
          <StepButton label={`Aumentar preço de ${product.name}`} onStep={() => setCents((c) => { const v = c + STEP_CENTS; setText(toInput(v)); setSaved(false); return v; })}>
            <Plus className="size-4" />
          </StepButton>
        </div>

        <div className="mt-auto flex min-h-8 items-center justify-between gap-2 text-xs text-muted-foreground">
          {error ? (
            <span className="text-destructive">{error}</span>
          ) : saved && !dirty ? (
            <span className="flex items-center gap-1 font-semibold text-lime">
              <Check className="size-3.5" /> Salvo
            </span>
          ) : (
            <span>{visible ? `Estoque ${product.stock}` : `Oculto · estoque ${product.stock}`}</span>
          )}
          {dirty && (
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="flex items-center gap-1 rounded-md bg-lime px-3 py-1.5 text-xs font-bold uppercase text-ink hover:bg-lime-glow disabled:opacity-60"
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : "Salvar"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

type Filter = "ALL" | "NO_PRICE" | Category;

export function PriceBoard({ products }: { products: Product[] }) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<Filter>("ALL");
  const [query, setQuery] = React.useState("");

  const noPrice = products.filter((p) => p.priceCents <= 0).length;
  const categories = Array.from(new Set(products.map((p) => p.category)));

  const q = query.trim().toLowerCase();
  const shown = products.filter((p) => {
    if (filter === "NO_PRICE" && p.priceCents > 0) return false;
    if (filter !== "ALL" && filter !== "NO_PRICE" && p.category !== filter) return false;
    return !q || `${p.name} ${p.flavor ?? ""}`.toLowerCase().includes(q);
  });

  const chip = (key: Filter, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setFilter(key)}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors",
        filter === key ? "border-lime text-lime" : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6 p-4 md:p-8">
      <header>
        <p className="font-mono text-xs uppercase tracking-widest text-lime">Painel do proprietário</p>
        <h1 className="display text-4xl text-foreground md:text-5xl">Preços rápidos</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Toque em − ou + para ajustar de R$ 1 em R$ 1 (segure para ir mais rápido), ou digite o valor. Produto sem preço fica
          oculto e aparece na loja assim que você salva um preço.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {chip("ALL", `Todos (${products.length})`)}
        {noPrice > 0 && chip("NO_PRICE", `Sem preço (${noPrice})`)}
        {categories.map((c) => chip(c, CATEGORY_LABEL[c]))}
        <label className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar produto…"
            aria-label="Buscar produto"
            className="h-9 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-lime focus:outline-none"
          />
        </label>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhum produto encontrado.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((p) => (
            <PriceCard key={p.id} product={p} onSaved={() => router.refresh()} />
          ))}
        </div>
      )}
    </div>
  );
}
