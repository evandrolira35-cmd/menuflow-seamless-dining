import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function ensureSuperAdmin(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "super_admin")
    .maybeSingle();
  if (error || !data) throw new Response("Forbidden", { status: 403 });
}

export const createRestaurantUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      restaurant_id: string;
      admin_email: string;
      admin_password: string;
      cozinha_email?: string | null;
      cozinha_password?: string | null;
    }) => d,
  )
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId);

    const { data: adminUser, error: e1 } = await supabaseAdmin.auth.admin.createUser({
      email: data.admin_email,
      password: data.admin_password,
      email_confirm: true,
    });
    if (e1 || !adminUser.user) throw new Response(`Erro admin: ${e1?.message}`, { status: 400 });

    await supabaseAdmin.from("user_roles").insert({
      user_id: adminUser.user.id,
      role: "restaurant_admin",
      restaurant_id: data.restaurant_id,
    });

    let cozinhaId: string | null = null;
    if (data.cozinha_email && data.cozinha_password) {
      const { data: c, error: e2 } = await supabaseAdmin.auth.admin.createUser({
        email: data.cozinha_email,
        password: data.cozinha_password,
        email_confirm: true,
      });
      if (e2 || !c.user) throw new Response(`Erro cozinha: ${e2?.message}`, { status: 400 });
      cozinhaId = c.user.id;
      await supabaseAdmin.from("user_roles").insert({
        user_id: c.user.id,
        role: "cozinha",
        restaurant_id: data.restaurant_id,
      });
    }

    return { admin_id: adminUser.user.id, cozinha_id: cozinhaId };
  });

export const resetUserPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { restaurant_id: string; role: "restaurant_admin" | "cozinha"; new_password: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId);
    const { data: ur } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("restaurant_id", data.restaurant_id)
      .eq("role", data.role)
      .maybeSingle();
    if (!ur) throw new Response("Usuário não encontrado", { status: 404 });
    const { error } = await supabaseAdmin.auth.admin.updateUserById(ur.user_id, {
      password: data.new_password,
    });
    if (error) throw new Response(error.message, { status: 400 });
    return { ok: true };
  });

export const deleteRestaurant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { restaurant_id: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId);
    const { data: users } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("restaurant_id", data.restaurant_id);
    for (const u of users ?? []) {
      await supabaseAdmin.auth.admin.deleteUser(u.user_id).catch(() => null);
    }
    await supabaseAdmin.from("restaurants").delete().eq("id", data.restaurant_id);
    return { ok: true };
  });

// Returns whether super admin signup is currently allowed (no super admin exists yet)
export const superAdminSignupAllowed = createServerFn({ method: "GET" }).handler(async () => {
  const { count } = await supabaseAdmin
    .from("user_roles")
    .select("*", { count: "exact", head: true })
    .eq("role", "super_admin");
  return { allowed: (count ?? 0) === 0 };
});

// Promote the currently authenticated user to super_admin.
// Token is required and validated against SUPERADMIN_SETUP_TOKEN env var.
// Once any super admin exists, this endpoint stops working entirely.
export const promoteSuperAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: { setup_token: string; access_token: string }) => d)
  .handler(async ({ data }) => {
    const expected = process.env.SUPERADMIN_SETUP_TOKEN;
    if (!expected) throw new Response("Setup desabilitado", { status: 403 });

    const { count } = await supabaseAdmin
      .from("user_roles")
      .select("*", { count: "exact", head: true })
      .eq("role", "super_admin");
    if ((count ?? 0) > 0) throw new Response("Setup já concluído", { status: 403 });

    if (!data.setup_token || data.setup_token !== expected) {
      throw new Response("Token inválido", { status: 403 });
    }

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(data.access_token);
    if (userErr || !userData?.user) throw new Response("Unauthorized", { status: 401 });

    await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userData.user.id, role: "super_admin", restaurant_id: null });
    return { ok: true };
  });

// ===== Financial / billing =====

export const getFinancialOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureSuperAdmin(context.userId);
    const [restaurants, payments] = await Promise.all([
      supabaseAdmin.from("restaurants").select("id, nome, plano, status, created_at"),
      supabaseAdmin.from("subscription_payments").select("*").order("mes_referencia", { ascending: false }),
    ]);
    return {
      restaurants: restaurants.data ?? [],
      payments: payments.data ?? [],
    };
  });

export const upsertPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (d: {
      id?: string;
      restaurant_id: string;
      valor: number;
      mes_referencia: string;
      vencimento: string;
      status: "pago" | "pendente" | "atrasado";
      pago_em?: string | null;
      observacao?: string | null;
    }) => d,
  )
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId);
    if (data.id) {
      const { error } = await supabaseAdmin
        .from("subscription_payments")
        .update({
          valor: data.valor,
          mes_referencia: data.mes_referencia,
          vencimento: data.vencimento,
          status: data.status,
          pago_em: data.status === "pago" ? data.pago_em ?? new Date().toISOString() : null,
          observacao: data.observacao ?? null,
        })
        .eq("id", data.id);
      if (error) throw new Response(error.message, { status: 400 });
    } else {
      const { error } = await supabaseAdmin.from("subscription_payments").insert({
        restaurant_id: data.restaurant_id,
        valor: data.valor,
        mes_referencia: data.mes_referencia,
        vencimento: data.vencimento,
        status: data.status,
        pago_em: data.status === "pago" ? data.pago_em ?? new Date().toISOString() : null,
        observacao: data.observacao ?? null,
      });
      if (error) throw new Response(error.message, { status: 400 });
    }
    return { ok: true };
  });

export const deletePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await ensureSuperAdmin(context.userId);
    const { error } = await supabaseAdmin.from("subscription_payments").delete().eq("id", data.id);
    if (error) throw new Response(error.message, { status: 400 });
    return { ok: true };
  });
