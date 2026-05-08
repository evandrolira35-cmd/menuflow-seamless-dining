import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/layout";
import { getDashboardMetrics, getMyRestaurant } from "@/lib/admin.functions";
import { brl } from "@/lib/format";
import { ShoppingBag, DollarSign, TrendingUp, AlertCircle, ArrowRight, ExternalLink } from "lucide-react";

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Restaurante" }] }),
  component: () => <AdminLayout><Page /></AdminLayout>,
});

function Page() {
  const mFn = useServerFn(getDashboardMetrics);
  const rFn = useServerFn(getMyRestaurant);
  const { data: m, isLoading } = useQuery({ queryKey: ["dash-m"], queryFn: () => mFn(), refetchInterval: 30000 });
  const { data: r } = useQuery({ queryKey: ["dash-r"], queryFn: () => rFn() });

  const cards = [
    { l: "Pedidos hoje", v: m?.pedidosHoje ?? 0, icon: ShoppingBag, c: "text-foreground" },
    { l: "Faturamento hoje", v: brl(m?.faturamentoHoje ?? 0), icon: DollarSign, c: "text-success" },
    { l: "Ticket médio", v: brl(m?.ticketMedio ?? 0), icon: TrendingUp, c: "text-primary" },
    { l: "Itens indisponíveis", v: m?.indisponiveis ?? 0, icon: AlertCircle, c: "text-warning" },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">{r?.restaurant?.nome ?? "Dashboard"}</h1>
          <p className="text-sm text-muted-foreground mt-1">Visão geral do seu restaurante.</p>
        </div>
        {r?.restaurant?.slug && (
          <a href={`/${r.restaurant.slug}`} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-2 border px-4 py-2.5 rounded-lg font-medium text-sm hover:bg-muted transition">
            Ver cardápio <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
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
        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="px-5 py-4 border-b flex items-center justify-between">
            <h2 className="font-semibold">Pedidos recentes</h2>
            <Link to="/admin/pedidos" className="text-sm text-primary inline-flex items-center gap-1">Ver todos <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="divide-y">
            {(m?.recent ?? []).map((o) => (
              <div key={o.id} className="px-5 py-3 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">#{o.numero_pedido}</div>
                  <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-muted">{o.status}</span>
                <span className="font-semibold">{brl(Number(o.total))}</span>
              </div>
            ))}
            {!isLoading && (m?.recent?.length ?? 0) === 0 && (
              <div className="px-5 py-12 text-center text-muted-foreground text-sm">Sem pedidos hoje.</div>
            )}
          </div>
        </div>

        <div className="rounded-xl border bg-card overflow-hidden">
          <div className="px-5 py-4 border-b">
            <h2 className="font-semibold">Mais pedidos (30 dias)</h2>
          </div>
          <div className="divide-y">
            {(m?.top ?? []).map((p, i) => (
              <div key={p.nome} className="px-5 py-3 flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <span className="h-6 w-6 rounded-full bg-primary-light text-primary text-xs flex items-center justify-center font-bold">{i + 1}</span>
                  <span className="font-medium">{p.nome}</span>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{p.qtd}x</div>
                  <div className="text-xs text-muted-foreground">{brl(p.total)}</div>
                </div>
              </div>
            ))}
            {!isLoading && (m?.top?.length ?? 0) === 0 && (
              <div className="px-5 py-12 text-center text-muted-foreground text-sm">Ainda sem dados.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
