import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fmtBRL } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/orders")({ component: () => <AdminLayout><LiveOrders /></AdminLayout> });

interface OrderRow {
  id: string; numero_pedido: number; status: string;
  total: number; subtotal: number; taxa: number; observacao_geral: string | null;
  created_at: string; tables: { numero: number } | null;
  order_items: { nome_produto: string; quantidade: number; observacao: string | null }[];
}

function LiveOrders() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id;
  const qc = useQueryClient();

  const { data: orders = [], isLoading } = useQuery<OrderRow[]>({
    queryKey: ["live-orders", restaurantId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, numero_pedido, status, total, subtotal, taxa, observacao_geral, created_at, tables(numero), order_items(nome_produto, quantidade, observacao)")
        .eq("restaurant_id", restaurantId!)
        .in("status", ["novo", "em_preparo", "pronto"])
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data as any) ?? [];
    },
    enabled: !!restaurantId,
  });

  useEffect(() => {
    if (!restaurantId) return;
    // mark seen
    supabase.from("orders").update({ visualizado: true }).eq("restaurant_id", restaurantId).eq("visualizado", false).then();
    const ch = supabase.channel(`orders-live-${restaurantId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `restaurant_id=eq.${restaurantId}` },
        () => qc.invalidateQueries({ queryKey: ["live-orders", restaurantId] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [restaurantId, qc]);

  const advance = async (id: string, status: string) => {
    const next = status === "novo" ? "em_preparo" : status === "em_preparo" ? "pronto" : "entregue";
    const { error } = await supabase.from("orders").update({ status: next }).eq("id", id);
    if (error) toast.error(error.message);
  };
  const cancel = async (id: string) => {
    const motivo = prompt("Motivo do cancelamento:");
    if (!motivo) return;
    const { error } = await supabase.from("orders").update({ status: "cancelado", observacao_geral: `Cancelado: ${motivo}` }).eq("id", id);
    if (error) toast.error(error.message);
  };

  const cols = useMemo(() => ({
    novo: orders.filter((o) => o.status === "novo"),
    em_preparo: orders.filter((o) => o.status === "em_preparo"),
    pronto: orders.filter((o) => o.status === "pronto"),
  }), [orders]);

  if (isLoading) return <Loader2 className="mx-auto h-6 w-6 animate-spin" />;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Column title="Novos" tone="primary" orders={cols.novo} onAdvance={advance} onCancel={cancel} pulse />
      <Column title="Em preparo" tone="warning" orders={cols.em_preparo} onAdvance={advance} onCancel={cancel} />
      <Column title="Prontos" tone="success" orders={cols.pronto} onAdvance={advance} onCancel={cancel} />
    </div>
  );
}

function Column({ title, tone, orders, onAdvance, onCancel, pulse }: any) {
  const toneCls = tone === "primary" ? "text-primary" : tone === "warning" ? "text-warning" : "text-success";
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2 className={`font-semibold ${toneCls}`}>{title}</h2>
        <span className="text-xs text-muted-foreground">{orders.length}</span>
      </div>
      <div className="space-y-3">
        {orders.length === 0 && <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhum pedido</div>}
        {orders.map((o: OrderRow) => (
          <div key={o.id} className={`rounded-lg border bg-card p-4 ${pulse ? "animate-pulse-slow border-primary" : ""}`}>
            <div className="flex items-center justify-between">
              <div className="font-bold">#{o.numero_pedido}</div>
              <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
            </div>
            <div className="text-sm text-muted-foreground">Mesa {o.tables?.numero ?? "—"}</div>
            <ul className="mt-3 space-y-1 text-sm">
              {o.order_items.map((it, i) => (
                <li key={i}>
                  <span className="font-semibold">{it.quantidade}×</span> {it.nome_produto}
                  {it.observacao && <div className="text-xs text-warning">↳ {it.observacao}</div>}
                </li>
              ))}
            </ul>
            {o.observacao_geral && <div className="mt-2 rounded bg-muted p-2 text-xs">{o.observacao_geral}</div>}
            <div className="mt-3 flex items-center justify-between">
              <div className="font-semibold">{fmtBRL(o.total)}</div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => onCancel(o.id)}>Cancelar</Button>
                <Button size="sm" onClick={() => onAdvance(o.id, o.status)}>
                  {o.status === "novo" ? "Iniciar" : o.status === "em_preparo" ? "Pronto" : "Entregue"}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
