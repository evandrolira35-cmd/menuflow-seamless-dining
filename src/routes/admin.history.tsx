import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { fmtBRL } from "@/lib/format";
import { StatusBadge } from "@/routes/admin.dashboard";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/admin/history")({ component: () => <AdminLayout><History /></AdminLayout> });

function History() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id!;
  const [period, setPeriod] = useState("7");
  const [status, setStatus] = useState("todos");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<any | null>(null);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["history", restaurantId, period, status],
    queryFn: async () => {
      const start = new Date();
      if (period === "hoje") start.setHours(0, 0, 0, 0);
      else start.setDate(start.getDate() - Number(period));
      let q = supabase.from("orders")
        .select("id, numero_pedido, status, total, subtotal, taxa, observacao_geral, created_at, tables(numero), order_items(nome_produto, quantidade, observacao, preco_unitario, subtotal)")
        .eq("restaurant_id", restaurantId)
        .gte("created_at", start.toISOString())
        .order("created_at", { ascending: false });
      if (status !== "todos") q = q.eq("status", status as any);
      const { data } = await q;
      return data ?? [];
    },
  });

  const filtered = orders.filter((o: any) =>
    !search || String(o.numero_pedido).includes(search) || String(o.tables?.numero ?? "").includes(search)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Buscar por # ou mesa" value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="hoje">Hoje</SelectItem>
            <SelectItem value="7">7 dias</SelectItem>
            <SelectItem value="30">30 dias</SelectItem>
            <SelectItem value="90">90 dias</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos status</SelectItem>
            <SelectItem value="entregue">Entregue</SelectItem>
            <SelectItem value="cancelado">Cancelado</SelectItem>
            <SelectItem value="novo">Novo</SelectItem>
            <SelectItem value="em_preparo">Em preparo</SelectItem>
            <SelectItem value="pronto">Pronto</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="rounded-lg border bg-card">
        {isLoading ? <div className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div> :
          filtered.length === 0 ? <div className="p-8 text-center text-muted-foreground">Nenhum pedido encontrado.</div> : (
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-muted-foreground"><tr>
              <th className="px-4 py-2">#</th><th className="px-4 py-2">Mesa</th><th className="px-4 py-2">Data</th><th className="px-4 py-2">Itens</th><th className="px-4 py-2">Total</th><th className="px-4 py-2">Status</th>
            </tr></thead>
            <tbody>
              {filtered.map((o: any) => (
                <tr key={o.id} className="border-b last:border-0 hover:bg-muted/50 cursor-pointer" onClick={() => setView(o)}>
                  <td className="px-4 py-2 font-medium">#{o.numero_pedido}</td>
                  <td className="px-4 py-2">Mesa {o.tables?.numero ?? "—"}</td>
                  <td className="px-4 py-2 text-muted-foreground">{new Date(o.created_at).toLocaleString("pt-BR")}</td>
                  <td className="px-4 py-2 text-muted-foreground">{o.order_items.length} item(s)</td>
                  <td className="px-4 py-2">{fmtBRL(o.total)}</td>
                  <td className="px-4 py-2"><StatusBadge status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {view && (
        <Dialog open onOpenChange={() => setView(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Pedido #{view.numero_pedido}</DialogTitle></DialogHeader>
            <div className="text-sm text-muted-foreground">
              Mesa {view.tables?.numero ?? "—"} · {new Date(view.created_at).toLocaleString("pt-BR")} · <StatusBadge status={view.status} />
            </div>
            <ul className="mt-4 divide-y">
              {view.order_items.map((it: any, i: number) => (
                <li key={i} className="py-2 text-sm">
                  <div className="flex justify-between">
                    <span><b>{it.quantidade}×</b> {it.nome_produto}</span>
                    <span>{fmtBRL(it.subtotal)}</span>
                  </div>
                  {it.observacao && <div className="text-xs text-muted-foreground">↳ {it.observacao}</div>}
                </li>
              ))}
            </ul>
            {view.observacao_geral && <div className="mt-2 rounded bg-muted p-2 text-xs">{view.observacao_geral}</div>}
            <div className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>{fmtBRL(view.subtotal)}</span></div>
              <div className="flex justify-between"><span>Taxa</span><span>{fmtBRL(view.taxa)}</span></div>
              <div className="flex justify-between border-t pt-1 font-bold"><span>Total</span><span>{fmtBRL(view.total)}</span></div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
