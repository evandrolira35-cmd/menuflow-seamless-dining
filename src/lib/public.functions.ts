import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

function pub() {
  return createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const getPublicMenu = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => z.object({ slug: z.string().min(1) }).parse(d))
  .handler(async ({ data }) => {
    const sb = pub();
    const { data: rest } = await sb.from("restaurants").select("*").eq("slug", data.slug).maybeSingle();
    if (!rest) return { restaurant: null, features: null, categories: [], products: [] };
    const { data: feat } = await sb.from("features").select("*").eq("restaurant_id", rest.id).maybeSingle();
    const { data: cats } = await sb.from("categories").select("*").eq("restaurant_id", rest.id).order("ordem");
    const { data: prods } = await sb.from("products").select("*").eq("restaurant_id", rest.id).order("ordem");
    return { restaurant: rest, features: feat, categories: cats ?? [], products: prods ?? [] };
  });

export const getKitchenOrders = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => z.object({ slug: z.string().min(1) }).parse(d))
  .handler(async ({ data }) => {
    const sb = pub();
    const { data: rest } = await sb.from("restaurants").select("id,nome,plano,status").eq("slug", data.slug).maybeSingle();
    if (!rest || rest.status !== "ativo") return { restaurant: null, orders: [] };
    const { data: orders } = await sb.from("orders").select("*,tables(numero),order_items(*)")
      .eq("restaurant_id", rest.id).in("status", ["novo", "em_preparo", "pronto"])
      .order("created_at");
    return { restaurant: rest, orders: orders ?? [] };
  });

export const callWaiter = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    restaurant_id: z.string().uuid(), table_id: z.string().uuid(),
    type: z.enum(["chamar_garcom", "pedir_conta"]),
  }).parse(d))
  .handler(async ({ data }) => {
    const sb = pub();
    await sb.from("notifications").insert({
      restaurant_id: data.restaurant_id, table_id: data.table_id, type: data.type,
    });
    return { ok: true };
  });

export const getTableBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string; numero: number }) => z.object({ slug: z.string(), numero: z.number().int() }).parse(d))
  .handler(async ({ data }) => {
    const sb = pub();
    const { data: rest } = await sb.from("restaurants").select("id").eq("slug", data.slug).maybeSingle();
    if (!rest) return { table: null };
    const { data: t } = await sb.from("tables").select("id,numero").eq("restaurant_id", rest.id).eq("numero", data.numero).maybeSingle();
    return { table: t };
  });

export const createPublicOrder = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({
    restaurant_id: z.string().uuid(),
    table_id: z.string().uuid(),
    observacao_geral: z.string().nullable().optional(),
    items: z.array(z.object({
      product_id: z.string().uuid().nullable().optional(),
      nome_produto: z.string(),
      preco_unitario: z.number(),
      quantidade: z.number().int().min(1),
      observacao: z.string().nullable().optional(),
    })).min(1),
  }).parse(d))
  .handler(async ({ data }) => {
    const sb = pub();
    const { data: res, error } = await sb.rpc("create_order", {
      _restaurant_id: data.restaurant_id, _table_id: data.table_id,
      _items: data.items as any, _observacao_geral: data.observacao_geral ?? undefined,
    });
    if (error) throw new Response(error.message, { status: 400 });
    return res as { order_id: string; numero_pedido: number; total: number };
  });
