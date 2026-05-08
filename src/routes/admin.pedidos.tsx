import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AdminLayout } from "@/components/admin/layout";
import { getOrders, updateOrderStatus, getMyRestaurant } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { brl } from "@/lib/format";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

const STATUS = [
  { id: "novo", l: "Novo", c: "bg-primary-light text-primary border-primary-border" },
  { id: "em_preparo", l: "Em preparo", c: "bg-warning-light text-warning border-warning/40" },
  { id: "pronto", l: "Pronto", c: "bg-success-light text-success border-success/40" },
  { id: "entregue", l: "Entregue", c: "bg-muted text-muted-foreground border-border" },
] as const;

export const Route = createFileRoute("/admin/pedidos")({
  head: () => ({ meta: [{ title: "Pedidos — Restaurante" }] }),
  component: () => <AdminLayout><Page /></AdminLayout>,
});

function Page() {
  const fn = useServerFn(getOrders);
  const upd = useServerFn(updateOrderStatus);
  const rFn = useServerFn(getMyRestaurant);
  const qc = useQueryClient();
  const { data: r } = useQuery({ queryKey: ["my-rest"], queryFn: () => rFn() });
  const { data, isLoading } = useQuery({ queryKey: ["orders"], queryFn: () => fn(), refetchInterval: 5000 });

  useEffect(() => {
    const rid = r?.restaurant?.id;
    if (!rid) return;
    const ch = supabase.channel(`orders-${rid}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `restaurant_id=eq.${rid}` },
        () => qc.invalidateQueries({ queryKey: ["orders"] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [r?.restaurant?.id, qc]);

  async function setStatus(id: string, status: any) {
    try {
      await upd({ data: { id, status } });
      qc.invalidateQueries({ queryKey: ["orders"] });
    } catch (e: any) { toast.error(e?.message || "Falha"); }
  }

  return (
    <div className="p-8 max-w-[1500px] mx-auto">
      <h1 className="text-2xl font-bold mb-6">Pedidos ao vivo</h1>
      {isLoading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS.map((col) => {
            const list = (data?.orders ?? []).filter((o: any) => o.status === col.id);
            return (
              <div key={col.id} className="rounded-xl border bg-card overflow-hidden">
                <div className={`px-4 py-3 border-b font-semibold text-sm flex items-center justify-between ${col.c}`}>
                  <span>{col.l}</span>
                  <span className="bg-white/60 rounded-full px-2 text-xs">{list.length}</span>
                </div>
                <div className="p-3 space-y-3 max-h-[70vh] overflow-auto">
                  {list.map((o: any) => (
                    <div key={o.id} className="rounded-lg border bg-background p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <div className="font-bold">#{o.numero_pedido}</div>
                        <div className="text-xs text-muted-foreground">Mesa {o.tables?.numero ?? "—"}</div>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">{new Date(o.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
                      <ul className="mt-2 space-y-1">
                        {o.order_items?.map((it: any) => (
                          <li key={it.id} className="flex justify-between gap-2">
                            <span>{it.quantidade}x {it.nome_produto}</span>
                            <span className="text-muted-foreground">{brl(Number(it.subtotal))}</span>
                          </li>
                        ))}
                      </ul>
                      {o.observacao_geral && <div className="mt-2 text-xs italic text-muted-foreground">"{o.observacao_geral}"</div>}
                      <div className="mt-2 pt-2 border-t flex items-center justify-between">
                        <span className="font-bold">{brl(Number(o.total))}</span>
                        <div className="flex gap-1">
                          {col.id !== "entregue" && (
                            <button onClick={() => setStatus(o.id, nextStatus(col.id))}
                              className="text-xs px-2 py-1 rounded bg-primary text-primary-foreground hover:bg-primary-hover">
                              {nextLabel(col.id)}
                            </button>
                          )}
                          {col.id === "novo" && (
                            <button onClick={() => setStatus(o.id, "cancelado")}
                              className="text-xs px-2 py-1 rounded border text-destructive hover:bg-destructive-light">
                              Cancelar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  {list.length === 0 && <div className="text-center text-xs text-muted-foreground py-8">Vazio</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function nextStatus(s: string) {
  return s === "novo" ? "em_preparo" : s === "em_preparo" ? "pronto" : "entregue";
}
function nextLabel(s: string) {
  return s === "novo" ? "Aceitar" : s === "em_preparo" ? "Pronto" : "Entregar";
}
