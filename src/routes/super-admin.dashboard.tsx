import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Search, Utensils, LogOut, Loader2, DollarSign } from "lucide-react";
import { fmtBRL, PLAN_PRICE } from "@/lib/format";
import { toast } from "sonner";
import { RestaurantForm } from "@/components/super-admin/restaurant-form";
import { RestaurantDetail } from "@/components/super-admin/restaurant-detail";

export const Route = createFileRoute("/super-admin/dashboard")({ component: SADashboard });

function SADashboard() {
  const { user, roles, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState<string>("todos");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [editing, setEditing] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && (!user || !roles.some((r) => r.role === "super_admin"))) {
      navigate({ to: "/super-admin/login" });
    }
  }, [user, roles, loading, navigate]);

  const { data: restaurants = [], isLoading } = useQuery({
    queryKey: ["sa-restaurants"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("restaurants")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const toggleStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "ativo" | "bloqueado" }) => {
      const { error } = await supabase.from("restaurants").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sa-restaurants"] });
      toast.success("Status atualizado");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const filtered = restaurants.filter((r) => {
    if (planFilter !== "todos" && r.plano !== planFilter) return false;
    if (statusFilter !== "todos" && r.status !== statusFilter) return false;
    if (search && !r.nome.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const total = restaurants.length;
  const ativos = restaurants.filter((r) => r.status === "ativo").length;
  const bloqueados = restaurants.filter((r) => r.status === "bloqueado").length;
  const mrr = restaurants
    .filter((r) => r.status === "ativo")
    .reduce((acc, r) => acc + PLAN_PRICE[r.plano as "basico" | "completo"], 0);

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Utensils className="h-4 w-4" />
            </div>
            <span className="font-bold">MenuFlow</span>
            <span className="ml-2 rounded-md bg-primary-light px-2 py-0.5 text-xs font-medium text-primary border border-primary-border">Super Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/super-admin/financeiro">
              <Button variant="secondary" size="sm"><DollarSign className="mr-1 h-4 w-4" /> Financeiro</Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={() => signOut().then(() => navigate({ to: "/super-admin/login" }))}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="grid gap-4 md:grid-cols-4">
          <Metric label="Restaurantes" value={total.toString()} />
          <Metric label="Ativos" value={ativos.toString()} accent="success" />
          <Metric label="Bloqueados" value={bloqueados.toString()} accent="destructive" />
          <Metric label="MRR estimado" value={fmtBRL(mrr)} accent="primary" />
        </div>

        <div className="mt-8 rounded-lg border bg-card">
          <div className="flex flex-wrap items-center gap-3 border-b p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input placeholder="Buscar restaurante..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={planFilter} onValueChange={setPlanFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos planos</SelectItem>
                <SelectItem value="basico">Básico</SelectItem>
                <SelectItem value="completo">Completo</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos status</SelectItem>
                <SelectItem value="ativo">Ativo</SelectItem>
                <SelectItem value="bloqueado">Bloqueado</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => setCreating(true)}><Plus className="mr-1 h-4 w-4" /> Cadastrar</Button>
          </div>

          {isLoading ? (
            <div className="p-12 text-center text-muted-foreground"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">Nenhum restaurante encontrado.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Restaurante</th>
                  <th className="px-4 py-3">Plano</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Cadastro</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b last:border-0 hover:bg-muted/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {r.logo_url ? (
                          <img src={r.logo_url} alt="" className="h-9 w-9 rounded-md object-cover" />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-muted">
                            <Utensils className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                        <div>
                          <div className="font-medium">{r.nome}</div>
                          <div className="text-xs text-muted-foreground">/{r.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${r.plano === "completo" ? "bg-primary-light text-primary border border-primary-border" : "bg-muted text-muted-foreground"}`}>
                        {r.plano === "completo" ? "Completo" : "Básico"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Switch
                        checked={r.status === "ativo"}
                        onCheckedChange={(v) => toggleStatus.mutate({ id: r.id, status: v ? "ativo" : "bloqueado" })}
                      />
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(r.created_at).toLocaleDateString("pt-BR")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setViewing(r.id)}>Ver</Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditing(r.id)}>Editar</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {creating && <RestaurantForm onClose={() => setCreating(false)} onSaved={() => { setCreating(false); qc.invalidateQueries({ queryKey: ["sa-restaurants"] }); }} />}
      {editing && <RestaurantForm restaurantId={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); qc.invalidateQueries({ queryKey: ["sa-restaurants"] }); }} />}
      {viewing && <RestaurantDetail restaurantId={viewing} onClose={() => setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} />}
    </div>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: "success" | "destructive" | "primary" }) {
  const color =
    accent === "success" ? "text-success" :
    accent === "destructive" ? "text-destructive" :
    accent === "primary" ? "text-primary" : "text-foreground";
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-2 text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
}
