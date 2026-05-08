import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { SuperAdminLayout } from "@/components/super-admin/layout";
import { getSuperAdminOverview } from "@/lib/super-admin.functions";
import { brl } from "@/lib/format";
import { Store, CheckCircle2, Ban, TrendingUp, ArrowRight, Plus } from "lucide-react";

export const Route = createFileRoute("/super-admin/")({
  head: () => ({ meta: [{ title: "Painel — Super admin" }] }),
  component: () => <SuperAdminLayout><Page /></SuperAdminLayout>,
});

function Page() {
  const fn = useServerFn(getSuperAdminOverview);
  const { data, isLoading } = useQuery({ queryKey: ["sa-overview"], queryFn: () => fn() });

  const cards = [
    { label: "Restaurantes", value: data?.total ?? 0, icon: Store, color: "text-foreground" },
    { label: "Ativos", value: data?.ativos ?? 0, icon: CheckCircle2, color: "text-success" },
    { label: "Bloqueados", value: data?.bloqueados ?? 0, icon: Ban, color: "text-destructive" },
    { label: "MRR", value: brl(data?.mrr ?? 0), icon: TrendingUp, color: "text-primary" },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Painel</h1>
          <p className="text-sm text-muted-foreground mt-1">Visão geral da operação.</p>
        </div>
        <Link to="/super-admin/restaurantes/novo" className="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2.5 rounded-lg font-semibold text-sm transition">
          <Plus className="h-4 w-4" /> Novo restaurante
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">{c.label}</div>
              <c.icon className={`h-4 w-4 ${c.color}`} />
            </div>
            <div className={`text-2xl font-bold mt-3 ${c.color}`}>{isLoading ? "—" : c.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-xl border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between">
          <h2 className="font-semibold">Restaurantes recentes</h2>
          <Link to="/super-admin/restaurantes" className="text-sm text-primary inline-flex items-center gap-1">
            Ver todos <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th className="text-left font-medium px-5 py-3">Nome</th>
              <th className="text-left font-medium px-5 py-3">Plano</th>
              <th className="text-left font-medium px-5 py-3">Status</th>
              <th className="text-left font-medium px-5 py-3">Cadastro</th>
            </tr>
          </thead>
          <tbody>
            {(data?.restaurants ?? []).slice(0, 8).map((r) => (
              <tr key={r.id} className="border-t hover:bg-muted/20">
                <td className="px-5 py-3">
                  <Link to="/super-admin/restaurantes/$id" params={{ id: r.id }} className="flex items-center gap-3 hover:text-primary">
                    {r.logo_url ? <img src={r.logo_url} alt="" className="h-8 w-8 rounded-full object-cover" />
                      : <div className="h-8 w-8 rounded-full bg-primary-light text-primary flex items-center justify-center text-xs font-bold">{r.nome[0]}</div>}
                    <div>
                      <div className="font-medium">{r.nome}</div>
                      <div className="text-xs text-muted-foreground">/{r.slug}</div>
                    </div>
                  </Link>
                </td>
                <td className="px-5 py-3 capitalize">{r.plano}</td>
                <td className="px-5 py-3">
                  <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                    r.status === "ativo" ? "bg-success-light text-success" : "bg-destructive-light text-destructive"
                  }`}>{r.status}</span>
                </td>
                <td className="px-5 py-3 text-muted-foreground">{new Date(r.created_at).toLocaleDateString("pt-BR")}</td>
              </tr>
            ))}
            {!isLoading && (data?.restaurants?.length ?? 0) === 0 && (
              <tr><td colSpan={4} className="px-5 py-12 text-center text-muted-foreground">Nenhum restaurante cadastrado ainda.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
