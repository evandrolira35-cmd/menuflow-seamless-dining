import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Utensils, LogOut, ArrowLeft, Plus, Download, CheckCircle2, AlertTriangle, Clock, Trash2, Pencil } from "lucide-react";
import { fmtBRL, PLAN_PRICE } from "@/lib/format";
import { toast } from "sonner";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from "recharts";
import { getFinancialOverview, upsertPayment, deletePayment } from "@/lib/admin.functions";

export const Route = createFileRoute("/super-admin/financeiro")({ component: Financeiro });

type Restaurant = { id: string; nome: string; plano: "basico" | "completo"; status: string; created_at: string };
type Payment = {
  id: string;
  restaurant_id: string;
  valor: number;
  mes_referencia: string;
  vencimento: string;
  pago_em: string | null;
  status: "pago" | "pendente" | "atrasado";
  observacao: string | null;
};

function Financeiro() {
  const { user, roles, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchOverview = useServerFn(getFinancialOverview);
  const upsert = useServerFn(upsertPayment);
  const remove = useServerFn(deletePayment);

  const [editing, setEditing] = useState<Partial<Payment> & { restaurant_id?: string } | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("todos");
  const [filterRest, setFilterRest] = useState<string>("todos");

  useEffect(() => {
    if (!loading && (!user || !roles.some((r) => r.role === "super_admin"))) {
      navigate({ to: "/super-admin/login" });
    }
  }, [user, roles, loading, navigate]);

  const { data, isLoading } = useQuery({
    queryKey: ["sa-financial"],
    queryFn: () => fetchOverview({}),
    enabled: !!user,
  });

  const restaurants: Restaurant[] = (data?.restaurants ?? []) as any;
  const payments: Payment[] = (data?.payments ?? []) as any;

  const restaurantsById = useMemo(() => Object.fromEntries(restaurants.map((r) => [r.id, r])), [restaurants]);

  const stats = useMemo(() => {
    const today = new Date();
    const monthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
    const mrrPotencial = restaurants
      .filter((r) => r.status === "ativo")
      .reduce((acc, r) => acc + (PLAN_PRICE[r.plano] ?? 0), 0);
    const arrPotencial = mrrPotencial * 12;
    const recebidoMes = payments
      .filter((p) => p.status === "pago" && p.mes_referencia.startsWith(monthKey))
      .reduce((a, p) => a + Number(p.valor), 0);
    const pendentes = payments.filter((p) => p.status === "pendente");
    const atrasados = payments.filter((p) => p.status === "atrasado");
    const aReceber = pendentes.reduce((a, p) => a + Number(p.valor), 0);
    const inadimplencia = atrasados.reduce((a, p) => a + Number(p.valor), 0);
    return { mrrPotencial, arrPotencial, recebidoMes, aReceber, inadimplencia, qtdAtrasados: atrasados.length, qtdPendentes: pendentes.length };
  }, [restaurants, payments]);

  const chart = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of payments) {
      if (p.status !== "pago") continue;
      const key = p.mes_referencia.slice(0, 7);
      m[key] = (m[key] ?? 0) + Number(p.valor);
    }
    return Object.entries(m)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([mes, valor]) => ({ mes: mes.slice(5) + "/" + mes.slice(2, 4), valor }));
  }, [payments]);

  const planChart = useMemo(() => {
    const counts: Record<string, number> = { basico: 0, completo: 0 };
    for (const r of restaurants.filter((r) => r.status === "ativo")) counts[r.plano] = (counts[r.plano] ?? 0) + 1;
    return [
      { plano: "Básico", qtd: counts.basico },
      { plano: "Completo", qtd: counts.completo },
    ];
  }, [restaurants]);

  const filtered = payments.filter((p) => {
    if (filterStatus !== "todos" && p.status !== filterStatus) return false;
    if (filterRest !== "todos" && p.restaurant_id !== filterRest) return false;
    return true;
  });

  const saveMut = useMutation({
    mutationFn: (p: any) => upsert({ data: p }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sa-financial"] });
      setEditing(null);
      toast.success("Salvo");
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sa-financial"] });
      toast.success("Removido");
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro"),
  });

  const exportCsv = () => {
    const rows = [["Restaurante", "Plano", "Mês ref.", "Vencimento", "Pago em", "Valor", "Status", "Obs."]];
    for (const p of filtered) {
      const r = restaurantsById[p.restaurant_id];
      rows.push([
        r?.nome ?? "—",
        r?.plano ?? "",
        p.mes_referencia,
        p.vencimento,
        p.pago_em ?? "",
        String(p.valor),
        p.status,
        (p.observacao ?? "").replace(/\n/g, " "),
      ]);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `financeiro_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const generateMonth = async () => {
    const today = new Date();
    const mes = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
    const venc = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-10`;
    const existing = new Set(payments.filter((p) => p.mes_referencia === mes).map((p) => p.restaurant_id));
    const targets = restaurants.filter((r) => r.status === "ativo" && !existing.has(r.id));
    if (targets.length === 0) { toast.info("Cobranças do mês já criadas"); return; }
    for (const r of targets) {
      await upsert({
        data: {
          restaurant_id: r.id,
          valor: PLAN_PRICE[r.plano] ?? 0,
          mes_referencia: mes,
          vencimento: venc,
          status: "pendente",
        },
      });
    }
    qc.invalidateQueries({ queryKey: ["sa-financial"] });
    toast.success(`${targets.length} cobranças criadas`);
  };

  if (loading || isLoading)
    return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-2">
            <Link to="/super-admin/dashboard" className="mr-2 rounded p-1 hover:bg-muted"><ArrowLeft className="h-4 w-4" /></Link>
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Utensils className="h-4 w-4" />
            </div>
            <span className="font-bold">MenuFlow</span>
            <span className="ml-2 rounded-md bg-primary-light px-2 py-0.5 text-xs font-medium text-primary border border-primary-border">Financeiro</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => signOut().then(() => navigate({ to: "/super-admin/login" }))}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
          <Metric label="MRR potencial" value={fmtBRL(stats.mrrPotencial)} accent="primary" hint="Restaurantes ativos × plano" />
          <Metric label="ARR potencial" value={fmtBRL(stats.arrPotencial)} hint="MRR × 12" />
          <Metric label="Recebido no mês" value={fmtBRL(stats.recebidoMes)} accent="success" />
          <Metric label="A receber" value={fmtBRL(stats.aReceber)} accent="warning" hint={`${stats.qtdPendentes} pendente(s)`} />
          <Metric label="Inadimplência" value={fmtBRL(stats.inadimplencia)} accent="destructive" hint={`${stats.qtdAtrasados} atrasado(s)`} />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-lg border bg-card p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold">Receita recebida (últimos 12 meses)</h3>
            <div className="mt-3 h-64">
              <ResponsiveContainer>
                <LineChart data={chart}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `R$${v}`} />
                  <Tooltip formatter={(v: any) => fmtBRL(v)} />
                  <Line type="monotone" dataKey="valor" stroke="hsl(var(--primary))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-lg border bg-card p-5">
            <h3 className="text-sm font-semibold">Restaurantes ativos por plano</h3>
            <div className="mt-3 h-64">
              <ResponsiveContainer>
                <BarChart data={planChart}>
                  <XAxis dataKey="plano" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="qtd" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="rounded-lg border bg-card">
          <div className="flex flex-wrap items-center gap-3 border-b p-4">
            <h3 className="mr-auto text-sm font-semibold">Cobranças</h3>
            <Select value={filterRest} onValueChange={setFilterRest}>
              <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos restaurantes</SelectItem>
                {restaurants.map((r) => <SelectItem key={r.id} value={r.id}>{r.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos status</SelectItem>
                <SelectItem value="pago">Pago</SelectItem>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="atrasado">Atrasado</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="secondary" onClick={exportCsv}><Download className="mr-1 h-4 w-4" /> CSV</Button>
            <Button variant="secondary" onClick={generateMonth}>Gerar mês atual</Button>
            <Button onClick={() => setEditing({ status: "pendente", valor: 0 })}><Plus className="mr-1 h-4 w-4" /> Nova</Button>
          </div>
          {filtered.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">Nenhuma cobrança encontrada.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Restaurante</th>
                  <th className="px-4 py-3">Mês ref.</th>
                  <th className="px-4 py-3">Vencimento</th>
                  <th className="px-4 py-3">Valor</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const r = restaurantsById[p.restaurant_id];
                  return (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="px-4 py-3 font-medium">{r?.nome ?? "—"}</td>
                      <td className="px-4 py-3">{p.mes_referencia.slice(0, 7)}</td>
                      <td className="px-4 py-3">{new Date(p.vencimento).toLocaleDateString("pt-BR")}</td>
                      <td className="px-4 py-3">{fmtBRL(p.valor)}</td>
                      <td className="px-4 py-3"><PaymentBadge status={p.status} /></td>
                      <td className="px-4 py-3 text-right">
                        {p.status !== "pago" && (
                          <Button size="sm" variant="ghost" onClick={() => saveMut.mutate({ ...p, status: "pago" })}>
                            <CheckCircle2 className="h-4 w-4 text-success" />
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => setEditing(p)}><Pencil className="h-4 w-4" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => { if (confirm("Remover?")) deleteMut.mutate(p.id); }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      <PaymentDialog
        open={!!editing}
        value={editing}
        restaurants={restaurants}
        onClose={() => setEditing(null)}
        onSave={(p) => saveMut.mutate(p)}
        saving={saveMut.isPending}
      />
    </div>
  );
}

function PaymentBadge({ status }: { status: string }) {
  if (status === "pago")
    return <span className="inline-flex items-center gap-1 rounded-md border bg-success-light px-2 py-0.5 text-xs font-medium text-success"><CheckCircle2 className="h-3 w-3" /> Pago</span>;
  if (status === "atrasado")
    return <span className="inline-flex items-center gap-1 rounded-md border bg-destructive-light px-2 py-0.5 text-xs font-medium text-destructive"><AlertTriangle className="h-3 w-3" /> Atrasado</span>;
  return <span className="inline-flex items-center gap-1 rounded-md border bg-warning-light px-2 py-0.5 text-xs font-medium text-warning"><Clock className="h-3 w-3" /> Pendente</span>;
}

function Metric({ label, value, accent, hint }: { label: string; value: string; accent?: "primary" | "success" | "destructive" | "warning"; hint?: string }) {
  const color =
    accent === "primary" ? "text-primary" :
    accent === "success" ? "text-success" :
    accent === "destructive" ? "text-destructive" :
    accent === "warning" ? "text-warning" : "text-foreground";
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={`mt-2 text-2xl font-bold ${color}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function PaymentDialog({
  open, value, restaurants, onClose, onSave, saving,
}: {
  open: boolean;
  value: any;
  restaurants: Restaurant[];
  onClose: () => void;
  onSave: (p: any) => void;
  saving: boolean;
}) {
  const [form, setForm] = useState<any>({});
  useEffect(() => { setForm(value ?? {}); }, [value]);

  if (!open) return null;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{form.id ? "Editar cobrança" : "Nova cobrança"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Restaurante</Label>
            <Select value={form.restaurant_id ?? ""} onValueChange={(v) => setForm({ ...form, restaurant_id: v })}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                {restaurants.map((r) => <SelectItem key={r.id} value={r.id}>{r.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Mês ref. (AAAA-MM-01)</Label>
              <Input type="date" value={form.mes_referencia ?? ""} onChange={(e) => setForm({ ...form, mes_referencia: e.target.value })} />
            </div>
            <div>
              <Label>Vencimento</Label>
              <Input type="date" value={form.vencimento ?? ""} onChange={(e) => setForm({ ...form, vencimento: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Valor (R$)</Label>
              <Input type="number" step="0.01" value={form.valor ?? 0} onChange={(e) => setForm({ ...form, valor: Number(e.target.value) })} />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={form.status ?? "pendente"} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pendente">Pendente</SelectItem>
                  <SelectItem value="pago">Pago</SelectItem>
                  <SelectItem value="atrasado">Atrasado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Observação</Label>
            <Input value={form.observacao ?? ""} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button
            disabled={saving || !form.restaurant_id || !form.mes_referencia || !form.vencimento}
            onClick={() => onSave(form)}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
