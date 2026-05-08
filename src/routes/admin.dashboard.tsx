import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fmtBRL } from "@/lib/format";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";

export const Route = createFileRoute("/admin/dashboard")({ component: () => <AdminLayout><Dashboard /></AdminLayout> });

function Dashboard() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id;

  const { data } = useQuery({
    queryKey: ["admin-overview", restaurantId],
    queryFn: async () => {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const [orders, products, lastOrders] = await Promise.all([
        supabase.from("orders").select("total, created_at, status, numero_pedido, table_id, tables(numero), order_items(nome_produto, quantidade)").eq("restaurant_id", restaurantId!).gte("created_at", today.toISOString()),
        supabase.from("products").select("id, disponivel").eq("restaurant_id", restaurantId!),
        supabase.from("orders").select("numero_pedido, total, status, created_at, tables(numero), order_items(nome_produto, quantidade)").eq("restaurant_id", restaurantId!).order("created_at", { ascending: false }).limit(10),
      ]);
      const valid = (orders.data ?? []).filter((o) => o.status !== "cancelado");
      const fat = valid.reduce((a, o) => a + Number(o.total), 0);
      const ticket = valid.length ? fat / valid.length : 0;
      const esgotados = (products.data ?? []).filter((p) => !p.disponivel).length;
      const byHour: Record<number, number> = {};
      for (const o of valid) {
        const h = new Date(o.created_at).getHours();
        byHour[h] = (byHour[h] ?? 0) + 1;
      }
      const chart = Array.from({ length: 24 }, (_, h) => ({ hora: `${h}h`, pedidos: byHour[h] ?? 0 }));
      const itemCount: Record<string, number> = {};
      for (const o of valid) for (const it of o.order_items ?? []) itemCount[it.nome_produto] = (itemCount[it.nome_produto] ?? 0) + it.quantidade;
      const top = Object.entries(itemCount).sort((a, b) => b[1] - a[1]).slice(0, 5);
      return { fat, ticket, count: valid.length, esgotados, chart, top, lastOrders: lastOrders.data ?? [] };
    },
    enabled: !!restaurantId,
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Metric label="Pedidos hoje" value={String(data?.count ?? 0)} />
        <Metric label="Faturamento hoje" value={fmtBRL(data?.fat ?? 0)} accent="primary" />
        <Metric label="Ticket médio" value={fmtBRL(data?.ticket ?? 0)} />
        <Metric label="Pratos esgotados" value={String(data?.esgotados ?? 0)} accent={data?.esgotados ? "warning" : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-lg border bg-card p-5">
          <h3 className="text-sm font-semibold">Pedidos por hora (hoje)</h3>
          <div className="mt-3 h-64">
            <ResponsiveContainer>
              <BarChart data={data?.chart ?? []}>
                <XAxis dataKey="hora" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="pedidos" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-lg border bg-card p-5">
          <h3 className="text-sm font-semibold">Mais pedidos hoje</h3>
          <ul className="mt-3 space-y-2 text-sm">
            {(data?.top ?? []).length === 0 && <li className="text-muted-foreground">Sem dados ainda.</li>}
            {data?.top.map(([nome, qtd], i) => (
              <li key={nome} className="flex justify-between border-b py-1.5 last:border-0">
                <span><span className="text-muted-foreground mr-2">{i + 1}.</span>{nome}</span>
                <span className="font-medium">{qtd}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="border-b px-5 py-3 text-sm font-semibold">Últimos pedidos</div>
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground">
            <tr><th className="px-5 py-2">#</th><th className="px-5 py-2">Mesa</th><th className="px-5 py-2">Itens</th><th className="px-5 py-2">Total</th><th className="px-5 py-2">Status</th></tr>
          </thead>
          <tbody>
            {(data?.lastOrders ?? []).map((o: any) => (
              <tr key={o.numero_pedido} className="border-t">
                <td className="px-5 py-2 font-medium">#{o.numero_pedido}</td>
                <td className="px-5 py-2">Mesa {o.tables?.numero ?? "—"}</td>
                <td className="px-5 py-2 text-muted-foreground">{(o.order_items ?? []).map((i: any) => `${i.quantidade}× ${i.nome_produto}`).join(", ")}</td>
                <td className="px-5 py-2">{fmtBRL(o.total)}</td>
                <td className="px-5 py-2"><StatusBadge status={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: "primary" | "warning" }) {
  const color = accent === "primary" ? "text-primary" : accent === "warning" ? "text-warning" : "text-foreground";
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-2 text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { l: string; cls: string }> = {
    novo: { l: "Novo", cls: "bg-primary-light text-primary border-primary-border" },
    em_preparo: { l: "Em preparo", cls: "bg-warning-light text-warning" },
    pronto: { l: "Pronto", cls: "bg-success-light text-success" },
    entregue: { l: "Entregue", cls: "bg-muted text-muted-foreground" },
    cancelado: { l: "Cancelado", cls: "bg-destructive-light text-destructive" },
  };
  const m = map[status] ?? { l: status, cls: "bg-muted" };
  return <span className={`rounded-md border px-2 py-0.5 text-xs ${m.cls}`}>{m.l}</span>;
}
