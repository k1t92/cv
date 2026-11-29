"use client";

import { useState } from "react";
import seed from "@/data/usda-seed.json";
import { SEED_DISHES } from "@/data/seed-dishes";
import { loadLibrary, removeLibrary, type SeedProduct } from "@/lib/db";
import { useApp } from "./app-provider";
import { Button } from "./ui";

export const LIBRARY_SIZE = { products: seed.length, dishes: SEED_DISHES.length };

export function useLibrary() {
  const { products, reloadProducts, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const loaded = products.filter((p) => p.seed_key?.startsWith("usda-sr28:")).length;

  async function load() {
    setBusy(true);
    try {
      const r = await loadLibrary(seed as SeedProduct[], SEED_DISHES);
      await reloadProducts();
      toast(r.products || r.dishes ? `Загружено: продуктов ${r.products}, блюд ${r.dishes}` : "Справочник уже загружен");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!window.confirm("Удалить все продукты справочника USDA и блюда-шаблоны? Ваши продукты и записи в дневнике останутся.")) return;
    setBusy(true);
    try {
      await removeLibrary();
      await reloadProducts();
      toast("Справочник удалён");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }
  return { loaded, busy, load, remove };
}

export function LoadLibraryButton({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const { busy, load } = useLibrary();
  return (
    <Button variant={variant} onClick={load} disabled={busy}>
      {busy ? "Загружаю…" : `Загрузить справочник (${LIBRARY_SIZE.products} продуктов, ${LIBRARY_SIZE.dishes} блюд)`}
    </Button>
  );
}
