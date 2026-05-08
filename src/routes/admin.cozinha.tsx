import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { getOrders, updateOrderStatus, getMyRestaurant } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { brl } from "@/lib/format";
import { ChefHat, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/cozinha")({
  head: () => ({ meta: [{ title: "Cozinha" }] }),
  component: KitchenPage,
});

function KitchenPage() {
  const { profile, loading, user, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fn = useServerFn(getOrders);
  const upd = useServerFn(updateOrderStatus);
  const rFn = useServerFn(getMyRestaurant);

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/admin/login" });
    else if (profile && !["restaurant_admin", "cozinha"].includes(profile.role)) navigate({ to: "/admin/login" });
  }, [user, profile, loading]);

  const { data: r } = useQuery({ queryKey: ["my-rest"], queryFn: () => rFn(), enabled: !!profile });
  const { data, isLoading } = useQuery({ queryKey: ["orders"], queryFn: () => fn(), refetchInterval: 4000, enabled: !!profile });

  useEffect(() => {
    const rid = r?.restaurant?.id;
    if (!rid) return;
    const ch = supabase.channel(`kitchen-${rid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `restaurant_id=eq.${rid}` },
        () => qc.invalidateQueries({ queryKey: ["orders"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [r?.restaurant?.id, qc]);

  if (loading || !profile) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  const orders = (data?.orders ?? []).filter((o: any) => ["novo", "em_preparo", "pronto"].includes(o.status));

  async function setStatus(id: string, status: any) {
    try { await upd({ data: { id, status } }); qc.invalidateQueries({ queryKey: ["orders"] }); }
    catch (e: any) { toast.error(e?.message || "Erro"); }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3 font-bold">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><ChefHat className="h-4 w-4" /></span>
            Cozinha — {r?.restaurant?.nome}
          </div>
          <button onClick={async () => { await signOut(); navigate({ to: "/admin/login" }); }}
            className="inline-flex items-center gap-2 text-sm border px-3 py-2 rounded-lg hover:bg-muted"><LogOut className="h-4 w-4" /> Sair</button>
        </div>
      </header>
      <main className="max-w-7xl mx-auto p-6">
        {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {orders.map((o: any) => (
              <div key={o.id} className={`rounded-xl border-2 bg-card p-4 ${o.status === "novo" ? "border-primary animate-pulse" : o.status === "em_preparo" ? "border-warning" : "border-success"}`}>
                <div className="flex items-center justify-between">
                  <div className="text-2xl font-bold">#{o.numero_pedido}</div>
                  <div className="text-sm text-muted-foreground">Mesa {o.tables?.numero ?? "—"}</div>
                </div>
                <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {o.order_items?.map((it: any) => (
                    <li key={it.id} className="flex justify-between gap-2"><span className="font-medium">{it.quantidade}x {it.nome_produto}</span><span className="text-muted-foreground">{brl(Number(it.subtotal))}</span></li>
                  ))}
                </ul>
                {o.observacao_geral && <div className="mt-2 text-xs italic text-warning bg-warning-light p-2 rounded">"{o.observacao_geral}"</div>}
                <div className="mt-3 pt-3 border-t flex gap-2">
                  {o.status === "novo" && <button onClick={() => setStatus(o.id, "em_preparo")} className="flex-1 bg-primary text-primary-foreground rounded-lg py-2 text-sm font-bold">Iniciar</button>}
                  {o.status === "em_preparo" && <button onClick={() => setStatus(o.id, "pronto")} className="flex-1 bg-success text-success-foreground rounded-lg py-2 text-sm font-bold">Pronto</button>}
                  {o.status === "pronto" && <button onClick={() => setStatus(o.id, "entregue")} className="flex-1 bg-muted rounded-lg py-2 text-sm font-bold">Entregue</button>}
                </div>
              </div>
            ))}
            {orders.length === 0 && <div className="col-span-full text-center text-muted-foreground py-16">Nenhum pedido na cozinha.</div>}
          </div>
        )}
      </main>
    </div>
  );
}
