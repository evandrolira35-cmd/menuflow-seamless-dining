import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";

function admin() {
  return createClient<Database>(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function getRestaurantId(userId: string): Promise<string> {
  const sb = admin();
  const { data } = await sb.from("profiles").select("restaurant_id,role").eq("id", userId).maybeSingle();
  if (!data || !data.restaurant_id || data.role !== "restaurant_admin") {
    throw new Response("Forbidden", { status: 403 });
  }
  return data.restaurant_id;
}

export const getMyRestaurant = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = admin();
    const userId = (context as any).userId as string;
    const { data: prof } = await sb.from("profiles").select("*").eq("id", userId).single();
    if (!prof?.restaurant_id) throw new Response("Sem restaurante", { status: 403 });
    const { data: rest } = await sb.from("restaurants").select("*").eq("id", prof.restaurant_id).single();
    const { data: feat } = await sb.from("features").select("*").eq("restaurant_id", prof.restaurant_id).maybeSingle();
    return { profile: prof, restaurant: rest, features: feat };
  });

export const getDashboardMetrics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const { data: orders } = await sb.from("orders").select("id,total,status,created_at,numero_pedido,table_id")
      .eq("restaurant_id", rid).gte("created_at", today.toISOString()).order("created_at", { ascending: false });
    const validas = (orders ?? []).filter((o) => o.status !== "cancelado");
    const faturamento = validas.reduce((s, o) => s + Number(o.total || 0), 0);
    const ticket = validas.length ? faturamento / validas.length : 0;
    const { count: indispCount } = await sb.from("products").select("id", { count: "exact", head: true })
      .eq("restaurant_id", rid).eq("disponivel", false);
    const { data: recent } = await sb.from("orders").select("id,numero_pedido,total,status,created_at")
      .eq("restaurant_id", rid).order("created_at", { ascending: false }).limit(8);
    // top products last 30d
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data: items } = await sb.from("order_items")
      .select("nome_produto,quantidade,subtotal,orders!inner(restaurant_id,created_at,status)")
      .eq("orders.restaurant_id", rid).gte("orders.created_at", since);
    const map = new Map<string, { qtd: number; total: number }>();
    (items ?? []).forEach((i: any) => {
      if (i.orders.status === "cancelado") return;
      const cur = map.get(i.nome_produto) || { qtd: 0, total: 0 };
      cur.qtd += i.quantidade; cur.total += Number(i.subtotal);
      map.set(i.nome_produto, cur);
    });
    const top = [...map.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.qtd - a.qtd).slice(0, 5);
    return {
      pedidosHoje: validas.length, faturamentoHoje: faturamento, ticketMedio: ticket,
      indisponiveis: indispCount ?? 0, recent: recent ?? [], top,
    };
  });

// ============== orders live ==============
export const getOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data: orders } = await sb.from("orders").select("*,tables(numero),order_items(*)")
      .eq("restaurant_id", rid).gte("created_at", since).order("created_at", { ascending: false });
    return { orders: orders ?? [] };
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    status: z.enum(["novo", "em_preparo", "pronto", "entregue", "cancelado"]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const { error } = await sb.from("orders").update({ status: data.status }).eq("id", data.id).eq("restaurant_id", rid);
    if (error) throw new Response(error.message, { status: 500 });
    return { ok: true };
  });

// ============== categories & products ==============
export const listCategories = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const { data } = await sb.from("categories").select("*").eq("restaurant_id", rid).order("ordem");
    return { categories: data ?? [] };
  });

export const upsertCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid().optional(),
    nome: z.string().min(1).max(60),
    icone: z.string().min(1).max(40),
    ordem: z.number().int().min(0).default(0),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    if (data.id) {
      await sb.from("categories").update({ nome: data.nome, icone: data.icone, ordem: data.ordem })
        .eq("id", data.id).eq("restaurant_id", rid);
    } else {
      await sb.from("categories").insert({ ...data, restaurant_id: rid });
    }
    return { ok: true };
  });

export const reorderCategories = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ ids: z.array(z.string().uuid()) }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    await Promise.all(data.ids.map((id, i) =>
      sb.from("categories").update({ ordem: i }).eq("id", id).eq("restaurant_id", rid)));
    return { ok: true };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    await sb.from("products").update({ category_id: null }).eq("category_id", data.id).eq("restaurant_id", rid);
    await sb.from("categories").delete().eq("id", data.id).eq("restaurant_id", rid);
    return { ok: true };
  });

export const listProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const { data } = await sb.from("products").select("*,categories(nome)")
      .eq("restaurant_id", rid).order("ordem");
    return { products: data ?? [] };
  });

const ProductSchema = z.object({
  id: z.string().uuid().optional(),
  nome: z.string().min(1).max(120),
  descricao: z.string().max(500).nullable().optional(),
  preco: z.number().min(0),
  category_id: z.string().uuid().nullable().optional(),
  tag: z.enum(["nenhuma", "popular", "novo", "vegano", "light", "chef", "promocao"]),
  disponivel: z.boolean(),
  foto_url: z.string().nullable().optional(),
});

export const upsertProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ProductSchema.parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    if (data.id) {
      await sb.from("products").update({
        nome: data.nome, descricao: data.descricao ?? null, preco: data.preco,
        category_id: data.category_id ?? null, tag: data.tag,
        disponivel: data.disponivel, foto_url: data.foto_url ?? null,
      }).eq("id", data.id).eq("restaurant_id", rid);
    } else {
      await sb.from("products").insert({
        restaurant_id: rid, nome: data.nome, descricao: data.descricao ?? null,
        preco: data.preco, category_id: data.category_id ?? null, tag: data.tag,
        disponivel: data.disponivel, foto_url: data.foto_url ?? null,
      });
    }
    return { ok: true };
  });

export const toggleProductAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), disponivel: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    await sb.from("products").update({ disponivel: data.disponivel }).eq("id", data.id).eq("restaurant_id", rid);
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    await sb.from("products").delete().eq("id", data.id).eq("restaurant_id", rid);
    return { ok: true };
  });

// ============== tables ==============
export const listTables = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const { data } = await sb.from("tables").select("*").eq("restaurant_id", rid).order("numero");
    return { tables: data ?? [] };
  });

export const createTables = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ quantidade: z.number().int().min(1).max(50) }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const { data: existing } = await sb.from("tables").select("numero").eq("restaurant_id", rid);
    const max = (existing ?? []).reduce((m, t) => Math.max(m, t.numero), 0);
    const rows = Array.from({ length: data.quantidade }, (_, i) => ({ restaurant_id: rid, numero: max + 1 + i }));
    await sb.from("tables").insert(rows);
    return { ok: true };
  });

export const deleteTable = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    await sb.from("tables").delete().eq("id", data.id).eq("restaurant_id", rid);
    return { ok: true };
  });

// ============== reports ==============
export const getReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { from: string; to: string }) => z.object({
    from: z.string(), to: z.string(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    const { data: orders } = await sb.from("orders").select("id,total,created_at,status,numero_pedido")
      .eq("restaurant_id", rid).gte("created_at", data.from).lte("created_at", data.to)
      .neq("status", "cancelado").order("created_at");
    const { data: items } = await sb.from("order_items")
      .select("nome_produto,quantidade,subtotal,orders!inner(restaurant_id,created_at,status)")
      .eq("orders.restaurant_id", rid).gte("orders.created_at", data.from).lte("orders.created_at", data.to);
    const totalPedidos = orders?.length ?? 0;
    const faturamento = (orders ?? []).reduce((s, o) => s + Number(o.total), 0);
    const ticket = totalPedidos ? faturamento / totalPedidos : 0;
    const map = new Map<string, { qtd: number; total: number }>();
    (items ?? []).forEach((i: any) => {
      if (i.orders.status === "cancelado") return;
      const cur = map.get(i.nome_produto) || { qtd: 0, total: 0 };
      cur.qtd += i.quantidade; cur.total += Number(i.subtotal);
      map.set(i.nome_produto, cur);
    });
    const pratos = [...map.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.qtd - a.qtd);
    // por dia
    const byDay = new Map<string, number>();
    (orders ?? []).forEach((o) => {
      const d = o.created_at.slice(0, 10);
      byDay.set(d, (byDay.get(d) || 0) + Number(o.total));
    });
    const serie = [...byDay.entries()].map(([dia, total]) => ({ dia, total })).sort((a, b) => a.dia.localeCompare(b.dia));
    return { totalPedidos, faturamento, ticket, itensVendidos: pratos.reduce((s, p) => s + p.qtd, 0), pratos, serie };
  });

// ============== configurações ==============
export const updateOwnRestaurant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    nome: z.string().min(1), telefone: z.string().nullable().optional(),
    endereco: z.string().nullable().optional(), cidade: z.string().nullable().optional(),
    estado: z.string().nullable().optional(),
    cor_primaria: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    cor_secundaria: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    logo_url: z.string().nullable().optional(),
    horario_abertura: z.string(), horario_fechamento: z.string(),
    dias_funcionamento: z.array(z.string()),
    mensagem_boas_vindas: z.string().nullable().optional(),
    informacoes_rodape: z.string().nullable().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const rid = await getRestaurantId((context as any).userId);
    const sb = admin();
    await sb.from("restaurants").update(data).eq("id", rid);
    return { ok: true };
  });

export const changeOwnPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ password: z.string().min(8) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = admin();
    await sb.auth.admin.updateUserById((context as any).userId, { password: data.password });
    return { ok: true };
  });
