import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtBRL } from "@/lib/format";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { Download } from "lucide-react";

export const Route = createFileRoute("/admin/reports")({ component: () => <AdminLayout><Reports /></AdminLayout> });

function Reports() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id!;
  const [period, setPeriod] = useState("7");

  const { data } = useQuery({
    queryKey: ["reports", restaurantId, period],
    queryFn: async () => {
      const start = new Date();
      if (period === "hoje") start.setHours(0, 0, 0, 0);
      else start.setDate(start.getDate() - Number(period));
      const { data: orders } = await supabase
        .from("orders")
        .select("total, created_at, status, order_items(nome_produto, quantidade, subtotal)")
        .eq("restaurant_id", restaurantId)
        .gte("created_at", start.toISOString())
        .neq("status", "cancelado");
      const list = orders ?? [];
      const fat = list.reduce((a, o) => a + Number(o.total), 0);
      const totalItens = list.reduce((a, o) => a + (o.order_items ?? []).reduce((b, i) => b + i.quantidade, 0), 0);
      const ticket = list.length ? fat / list.length : 0;
      const byDay: Record<string, number> = {};
      for (const o of list) {
        const d = new Date(o.created_at).toLocaleDateString("pt-BR");
        byDay[d] = (byDay[d] ?? 0) + Number(o.total);
      }
      const chart = Object.entries(byDay).map(([dia, val]) => ({ dia, faturamento: val }));
      const products: Record<string, { qtd: number; fat: number }> = {};
      for (const o of list) for (const it of o.order_items ?? []) {
        products[it.nome_produto] = products[it.nome_produto] ?? { qtd: 0, fat: 0 };
        products[it.nome_produto].qtd += it.quantidade;
        products[it.nome_produto].fat += Number(it.subtotal);
      }
      const top = Object.entries(products).sort((a, b) => b[1].qtd - a[1].qtd);
      return { fat, ticket, count: list.length, totalItens, chart, top };
    },
  });

  const exportCsv = () => {
    const rows = [["Prato", "Quantidade", "Faturamento"]];
    for (const [nome, v] of data?.top ?? []) rows.push([nome, String(v.qtd), String(v.fat.toFixed(2))]);
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "relatorio.csv";
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="hoje">Hoje</SelectItem>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="secondary" onClick={exportCsv}><Download className="mr-1 h-4 w-4" /> Exportar CSV</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <Card label="Pedidos" value={String(data?.count ?? 0)} />
        <Card label="Faturamento" value={fmtBRL(data?.fat ?? 0)} />
        <Card label="Ticket médio" value={fmtBRL(data?.ticket ?? 0)} />
        <Card label="Itens vendidos" value={String(data?.totalItens ?? 0)} />
      </div>
      <div className="rounded-lg border bg-card p-5">
        <h3 className="text-sm font-semibold">Faturamento por dia</h3>
        <div className="mt-3 h-64">
          <ResponsiveContainer>
            <BarChart data={data?.chart ?? []}>
              <XAxis dataKey="dia" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: any) => fmtBRL(v)} />
              <Bar dataKey="faturamento" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="rounded-lg border bg-card">
        <div className="border-b px-5 py-3 text-sm font-semibold">Pratos mais vendidos</div>
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground"><tr><th className="px-5 py-2">Prato</th><th className="px-5 py-2">Qtd</th><th className="px-5 py-2">Faturamento</th></tr></thead>
          <tbody>
            {(data?.top ?? []).map(([nome, v]) => (
              <tr key={nome} className="border-t"><td className="px-5 py-2">{nome}</td><td className="px-5 py-2">{v.qtd}</td><td className="px-5 py-2">{fmtBRL(v.fat)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border bg-card p-5"><div className="text-xs uppercase text-muted-foreground">{label}</div><div className="mt-2 text-2xl font-bold">{value}</div></div>;
}
