import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AdminLayout } from "@/components/admin/layout";
import { getReports } from "@/lib/admin.functions";
import { brl } from "@/lib/format";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { TrendingUp, Receipt, ShoppingCart, Hash } from "lucide-react";

export const Route = createFileRoute("/admin/relatorios")({
  head: () => ({ meta: [{ title: "Relatórios — Restaurante" }] }),
  component: () => <AdminLayout><Page /></AdminLayout>,
});

function Page() {
  const fn = useServerFn(getReports);
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthAgo);
  const [to, setTo] = useState(today);

  const { data, isLoading } = useQuery({
    queryKey: ["reports", from, to],
    queryFn: () => fn({ data: { from: from + "T00:00:00Z", to: to + "T23:59:59Z" } }),
  });

  const cards = [
    { l: "Pedidos", v: data?.totalPedidos ?? 0, icon: ShoppingCart, c: "text-foreground" },
    { l: "Faturamento", v: brl(data?.faturamento ?? 0), icon: TrendingUp, c: "text-success" },
    { l: "Ticket médio", v: brl(data?.ticket ?? 0), icon: Receipt, c: "text-primary" },
    { l: "Itens vendidos", v: data?.itensVendidos ?? 0, icon: Hash, c: "text-warning" },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Relatórios</h1>

      <div className="flex gap-3 mb-6 flex-wrap">
        <DateField label="De" value={from} onChange={setFrom} />
        <DateField label="Até" value={to} onChange={setTo} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.l} className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">{c.l}</div>
              <c.icon className={`h-4 w-4 ${c.c}`} />
            </div>
            <div className={`text-2xl font-bold mt-3 ${c.c}`}>{isLoading ? "—" : c.v}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mt-6">
        <div className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold mb-4">Faturamento por dia</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <LineChart data={data?.serie ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="dia" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v: any) => brl(Number(v))} />
                <Line type="monotone" dataKey="total" stroke="oklch(0.66 0.19 42)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold mb-4">Pratos mais vendidos</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={(data?.pratos ?? []).slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="nome" fontSize={10} angle={-20} textAnchor="end" height={70} />
                <YAxis fontSize={11} />
                <Tooltip />
                <Bar dataKey="qtd" fill="oklch(0.66 0.19 42)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b font-semibold">Ranking de pratos</div>
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr><th className="text-left px-5 py-2">#</th><th className="text-left px-5 py-2">Prato</th><th className="text-right px-5 py-2">Qtd</th><th className="text-right px-5 py-2">Total</th></tr>
          </thead>
          <tbody>
            {(data?.pratos ?? []).map((p, i) => (
              <tr key={p.nome} className="border-t">
                <td className="px-5 py-2 text-muted-foreground">{i + 1}</td>
                <td className="px-5 py-2 font-medium">{p.nome}</td>
                <td className="px-5 py-2 text-right">{p.qtd}</td>
                <td className="px-5 py-2 text-right font-semibold">{brl(p.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input type="date" value={value} onChange={(e) => onChange(e.target.value)}
        className="px-3 py-1.5 rounded-lg border bg-card" />
    </label>
  );
}
