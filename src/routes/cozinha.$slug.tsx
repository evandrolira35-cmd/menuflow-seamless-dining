import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth-context";
import { LogOut, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/cozinha/$slug")({ component: Kitchen });

function Kitchen() {
  const { slug } = useParams({ from: "/cozinha/$slug" });
  const { user, signIn, signOut, refreshRoles, roles, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const lastCount = useRef(0);
  const qc = useQueryClient();

  const { data: rest } = useQuery({
    queryKey: ["k-rest", slug],
    queryFn: async () => {
      const { data } = await supabase.from("restaurants").select("id, nome, status").eq("slug", slug).maybeSingle();
      return data;
    },
  });

  const { data: features } = useQuery({
    queryKey: ["k-feat", rest?.id],
    queryFn: async () => (await supabase.from("features").select("*").eq("restaurant_id", rest!.id).maybeSingle()).data,
    enabled: !!rest?.id,
  });

  const isCozinha = roles.some((r) => r.role === "cozinha" && r.restaurant_id === rest?.id);

  const { data: orders = [] } = useQuery({
    queryKey: ["kitchen-orders", rest?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("id, numero_pedido, status, observacao_geral, created_at, tables(numero), order_items(nome_produto, quantidade, observacao)")
        .eq("restaurant_id", rest!.id)
        .in("status", ["novo", "em_preparo", "pronto"])
        .order("created_at");
      return (data ?? []) as any[];
    },
    enabled: !!rest?.id && isCozinha,
  });

  useEffect(() => {
    if (!rest?.id || !isCozinha) return;
    const ch = supabase.channel(`k-${rest.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `restaurant_id=eq.${rest.id}` },
        () => qc.invalidateQueries({ queryKey: ["kitchen-orders", rest.id] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [rest?.id, isCozinha, qc]);

  // beep on new order
  useEffect(() => {
    const novos = orders.filter((o) => o.status === "novo").length;
    if (novos > lastCount.current) {
      try {
        if (!audioRef.current) audioRef.current = new AudioContext();
        const ctx = audioRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 800; osc.connect(gain); gain.connect(ctx.destination);
        gain.gain.setValueAtTime(0.3, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
        osc.start(); osc.stop(ctx.currentTime + 0.3);
      } catch {}
    }
    lastCount.current = novos;
  }, [orders]);

  const advance = async (id: string, status: string) => {
    const next = status === "novo" ? "em_preparo" : status === "em_preparo" ? "pronto" : "entregue";
    await supabase.from("orders").update({ status: next }).eq("id", id);
  };

  const onLogin = async (e: FormEvent) => {
    e.preventDefault(); setLoggingIn(true);
    const { error } = await signIn(email, pwd);
    if (error) { toast.error(error); setLoggingIn(false); return; }
    await refreshRoles();
    setLoggingIn(false);
  };

  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!rest) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Restaurante não encontrado</div>;
  if (rest.status === "bloqueado") return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Acesso suspenso</div>;
  if (!features?.painel_cozinha) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Painel da cozinha não habilitado para este restaurante.</div>;

  if (!user || !isCozinha) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <form onSubmit={onLogin} className="w-full max-w-sm rounded-lg border bg-card p-6">
          <h1 className="text-xl font-bold">{rest.nome}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Acesso da cozinha</p>
          <div className="mt-4 space-y-3">
            <div><Label>E-mail</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><Label>Senha</Label><Input type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} /></div>
            <Button type="submit" className="w-full" disabled={loggingIn}>{loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar"}</Button>
          </div>
        </form>
      </div>
    );
  }

  const cardCls = (s: string) => s === "novo" ? "bg-primary-light border-primary animate-pulse" : s === "em_preparo" ? "bg-warning-light border-warning" : "bg-success-light border-success";

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b bg-card px-6 py-4">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold">{rest.nome}</h1>
          <span className="rounded-full bg-success-light px-3 py-1 text-xs font-medium text-success">● Cozinha ativa</span>
        </div>
        <Button variant="ghost" onClick={signOut}><LogOut className="h-5 w-5" /></Button>
      </header>
      <main className="grid gap-4 p-6 md:grid-cols-2">
        {orders.length === 0 && <div className="md:col-span-2 rounded-lg border-2 border-dashed p-12 text-center text-2xl text-muted-foreground">Sem pedidos no momento</div>}
        {orders.map((o) => {
          const mins = Math.floor((Date.now() - new Date(o.created_at).getTime()) / 60000);
          return (
            <div key={o.id} className={`rounded-lg border-4 p-6 ${cardCls(o.status)}`}>
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-4xl font-black">#{o.numero_pedido}</div>
                  <div className="text-2xl font-bold">Mesa {o.tables?.numero ?? "—"}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-muted-foreground">{new Date(o.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>
                  <div className="text-2xl font-bold">{mins} min</div>
                </div>
              </div>
              <ul className="mt-4 space-y-2 text-lg">
                {o.order_items.map((it: any, i: number) => (
                  <li key={i}>
                    <span className="font-bold">{it.quantidade}×</span> {it.nome_produto}
                    {it.observacao && <div className="text-base text-warning font-medium">↳ {it.observacao}</div>}
                  </li>
                ))}
              </ul>
              {o.observacao_geral && <div className="mt-3 rounded bg-card p-3 text-base">{o.observacao_geral}</div>}
              <Button size="lg" className="mt-4 w-full text-lg" onClick={() => advance(o.id, o.status)}>
                {o.status === "novo" ? "Iniciar preparo" : o.status === "em_preparo" ? "Marcar como pronto" : "Entregue"}
              </Button>
            </div>
          );
        })}
      </main>
    </div>
  );
}
