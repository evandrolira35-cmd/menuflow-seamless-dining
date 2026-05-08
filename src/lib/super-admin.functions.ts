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

async function assertSuperAdmin(supabase: any, userId: string) {
  const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (!data || data.role !== "super_admin") throw new Response("Forbidden", { status: 403 });
}

// ================== Setup primeiro super admin ==================
export const superAdminExists = createServerFn({ method: "GET" }).handler(async () => {
  const sb = admin();
  const { count } = await sb.from("profiles").select("id", { count: "exact", head: true }).eq("role", "super_admin");
  return { exists: (count ?? 0) > 0 };
});

export const promoteSuperAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { setup_token: string }) => z.object({ setup_token: z.string().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const expected = process.env.SUPERADMIN_SETUP_TOKEN;
    if (!expected) throw new Response("Setup token não configurado", { status: 500 });
    if (data.setup_token !== expected) throw new Response("Token inválido", { status: 401 });
    const sb = admin();
    const { count } = await sb.from("profiles").select("id", { count: "exact", head: true }).eq("role", "super_admin");
    if ((count ?? 0) > 0) throw new Response("Super admin já existe", { status: 409 });
    const userId = (context as any).userId as string;
    const { data: u } = await sb.auth.admin.getUserById(userId);
    await sb.from("profiles").upsert({
      id: userId, role: "super_admin", restaurant_id: null, email: u.user?.email ?? null,
    });
    return { ok: true };
  });

// ================== Dashboard ==================
export const getSuperAdminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin((context as any).supabase, (context as any).userId);
    const sb = admin();
    const { data: rests } = await sb.from("restaurants").select("id,nome,slug,plano,status,logo_url,created_at,cidade,estado").order("created_at", { ascending: false });
    const total = rests?.length ?? 0;
    const ativos = rests?.filter((r) => r.status === "ativo").length ?? 0;
    const bloqueados = total - ativos;
    const mrr = (rests ?? []).reduce((s, r) => r.status === "ativo" ? s + (r.plano === "completo" ? 129.9 : 79.9) : s, 0);
    return { total, ativos, bloqueados, mrr, restaurants: rests ?? [] };
  });

// ================== Criar restaurante + admin + cozinha ==================
const RestaurantInput = z.object({
  nome: z.string().min(2).max(120),
  slug: z.string().min(2).max(60).regex(/^[a-z0-9-]+$/),
  cnpj: z.string().optional().nullable(),
  telefone: z.string().optional().nullable(),
  email_proprietario: z.string().email().optional().nullable().or(z.literal("")),
  endereco: z.string().optional().nullable(),
  cidade: z.string().optional().nullable(),
  estado: z.string().optional().nullable(),
  cor_primaria: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  cor_secundaria: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  logo_url: z.string().optional().nullable(),
  horario_abertura: z.string(),
  horario_fechamento: z.string(),
  dias_funcionamento: z.array(z.string()),
  mensagem_boas_vindas: z.string().optional().nullable(),
  informacoes_rodape: z.string().optional().nullable(),
  plano: z.enum(["basico", "completo"]),
  status: z.enum(["ativo", "bloqueado"]),
  features: z.object({
    chamar_garcom: z.boolean(),
    pedir_conta: z.boolean(),
    pedido_direto: z.boolean(),
    painel_cozinha: z.boolean(),
    avaliacao: z.boolean(),
    taxa_servico: z.boolean(),
    percentual_taxa: z.number().min(0).max(30),
  }),
  admin_email: z.string().email(),
  admin_password: z.string().min(8),
  cozinha_email: z.string().email().optional().nullable().or(z.literal("")),
  cozinha_password: z.string().optional().nullable().or(z.literal("")),
});

export const createRestaurant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RestaurantInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin((context as any).supabase, (context as any).userId);
    const sb = admin();
    const { data: existing } = await sb.from("restaurants").select("id").eq("slug", data.slug).maybeSingle();
    if (existing) throw new Response("Slug já em uso", { status: 409 });

    const isBasico = data.plano === "basico";
    const { data: rest, error } = await sb.from("restaurants").insert({
      nome: data.nome, slug: data.slug, cnpj: data.cnpj || null, telefone: data.telefone || null,
      email_proprietario: data.email_proprietario || null, endereco: data.endereco || null,
      cidade: data.cidade || null, estado: data.estado || null,
      cor_primaria: data.cor_primaria, cor_secundaria: data.cor_secundaria,
      logo_url: data.logo_url || null,
      horario_abertura: data.horario_abertura, horario_fechamento: data.horario_fechamento,
      dias_funcionamento: data.dias_funcionamento,
      mensagem_boas_vindas: data.mensagem_boas_vindas || null,
      informacoes_rodape: data.informacoes_rodape || null,
      plano: data.plano, status: data.status,
    }).select().single();
    if (error) throw new Response(error.message, { status: 500 });

    await sb.from("features").insert({
      restaurant_id: rest.id,
      chamar_garcom: data.features.chamar_garcom,
      pedir_conta: data.features.pedir_conta,
      pedido_direto: isBasico ? false : data.features.pedido_direto,
      painel_cozinha: isBasico ? false : data.features.painel_cozinha,
      avaliacao: data.features.avaliacao,
      taxa_servico: data.features.taxa_servico,
      percentual_taxa: data.features.percentual_taxa,
    });
    await sb.from("subscriptions").insert({ restaurant_id: rest.id, status: "trialing" });

    // admin user
    const { data: adm, error: e1 } = await sb.auth.admin.createUser({
      email: data.admin_email, password: data.admin_password, email_confirm: true,
    });
    if (e1) throw new Response("Admin: " + e1.message, { status: 500 });
    await sb.from("profiles").insert({
      id: adm.user!.id, restaurant_id: rest.id, role: "restaurant_admin",
      email: data.admin_email, nome: data.nome,
    });

    if (data.cozinha_email && data.cozinha_password) {
      const { data: cz, error: e2 } = await sb.auth.admin.createUser({
        email: data.cozinha_email, password: data.cozinha_password, email_confirm: true,
      });
      if (e2) throw new Response("Cozinha: " + e2.message, { status: 500 });
      await sb.from("profiles").insert({
        id: cz.user!.id, restaurant_id: rest.id, role: "cozinha",
        email: data.cozinha_email, nome: "Cozinha",
      });
    }
    return { id: rest.id };
  });

export const updateRestaurant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    patch: z.record(z.string(), z.any()),
    features: z.record(z.string(), z.any()).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin((context as any).supabase, (context as any).userId);
    const sb = admin();
    const isBasico = data.patch.plano === "basico";
    const { error } = await sb.from("restaurants").update(data.patch as any).eq("id", data.id);
    if (error) throw new Response(error.message, { status: 500 });
    if (data.features) {
      const f: any = { ...data.features };
      if (isBasico) { f.pedido_direto = false; f.painel_cozinha = false; }
      await sb.from("features").update(f).eq("restaurant_id", data.id);
    }
    return { ok: true };
  });

export const deleteRestaurant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin((context as any).supabase, (context as any).userId);
    const sb = admin();
    const { data: profs } = await sb.from("profiles").select("id").eq("restaurant_id", data.id);
    for (const p of profs ?? []) {
      await sb.auth.admin.deleteUser(p.id).catch(() => {});
    }
    await sb.from("restaurants").delete().eq("id", data.id);
    return { ok: true };
  });

export const getRestaurantDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin((context as any).supabase, (context as any).userId);
    const sb = admin();
    const { data: rest } = await sb.from("restaurants").select("*").eq("id", data.id).single();
    const { data: feat } = await sb.from("features").select("*").eq("restaurant_id", data.id).maybeSingle();
    const { data: profs } = await sb.from("profiles").select("id,role,email,nome").eq("restaurant_id", data.id);
    return { restaurant: rest, features: feat, profiles: profs ?? [] };
  });
