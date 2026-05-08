import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { SuperAdminLayout } from "@/components/super-admin/layout";
import { getSuperAdminOverview } from "@/lib/super-admin.functions";
import { Plus, Search } from "lucide-react";

export const Route = createFileRoute("/super-admin/restaurantes/")({
  head: () => ({ meta: [{ title: "Restaurantes — Super admin" }] }),
  component: () => <SuperAdminLayout><Page /></SuperAdminLayout>,
});

function Page() {
  const fn = useServerFn(getSuperAdminOverview);
  const { data, isLoading } = useQuery({ queryKey: ["sa-overview"], queryFn: () => fn() });
  const [q, setQ] = useState("");
  const [plano, setPlano] = useState<string>("");
  const [status, setStatus] = useState<string>("");

  const filtered = useMemo(() => {
    return (data?.restaurants ?? []).filter((r) => {
      if (q && !`${r.nome} ${r.slug}`.toLowerCase().includes(q.toLowerCase())) return false;
      if (plano && r.plano !== plano) return false;
      if (status && r.status !== status) return false;
      return true;
    });
  }, [data, q, plano, status]);

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Restaurantes</h1>
          <p className="text-sm text-muted-foreground mt-1">Gerencie todos os restaurantes da plataforma.</p>
        </div>
        <Link to="/super-admin/restaurantes/novo" className="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground px-4 py-2.5 rounded-lg font-semibold text-sm transition">
          <Plus className="h-4 w-4" /> Novo restaurante
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-60">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou slug..."
            className="w-full pl-10 pr-3 py-2.5 rounded-lg border bg-card text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
        </div>
        <select value={plano} onChange={(e) => setPlano(e.target.value)} className="px-3 py-2.5 rounded-lg border bg-card text-sm">
          <option value="">Todos os planos</option><option value="basico">Básico</option><option value="completo">Completo</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2.5 rounded-lg border bg-card text-sm">
          <option value="">Todos status</option><option value="ativo">Ativo</option><option value="bloqueado">Bloqueado</option>
        </select>
      </div>

      <div className="rounded-xl border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              <th className="text-left font-medium px-5 py-3">Restaurante</th>
              <th className="text-left font-medium px-5 py-3">Plano</th>
              <th className="text-left font-medium px-5 py-3">Status</th>
              <th className="text-left font-medium px-5 py-3">Cidade</th>
              <th className="text-left font-medium px-5 py-3">Cadastro</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="border-t hover:bg-muted/20 cursor-pointer">
                <td className="px-5 py-3">
                  <Link to="/super-admin/restaurantes/$id" params={{ id: r.id }} className="flex items-center gap-3 hover:text-primary">
                    {r.logo_url ? <img src={r.logo_url} alt="" className="h-9 w-9 rounded-full object-cover" />
                      : <div className="h-9 w-9 rounded-full bg-primary-light text-primary flex items-center justify-center text-sm font-bold">{r.nome[0]}</div>}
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
                <td className="px-5 py-3 text-muted-foreground">{r.cidade ? `${r.cidade}/${r.estado}` : "—"}</td>
                <td className="px-5 py-3 text-muted-foreground">{new Date(r.created_at).toLocaleDateString("pt-BR")}</td>
              </tr>
            ))}
            {!isLoading && filtered.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">Nenhum restaurante encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
