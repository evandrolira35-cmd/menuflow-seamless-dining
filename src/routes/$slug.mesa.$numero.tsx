import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { fmtBRL, DAY_INDEX_TO_KEY } from "@/lib/format";
import { Search, Plus, Minus, X, Bell, ChefHat, Loader2, ShoppingCart, CheckCircle2, Star } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/$slug/mesa/$numero")({ component: CustomerMenu });

interface CartItem { product_id: string; nome_produto: string; preco_unitario: number; quantidade: number; observacao: string; }

function CustomerMenu() {
  const { slug, numero } = useParams({ from: "/$slug/mesa/$numero" });
  const numeroMesa = Number(numero);
  const [query, setQuery] = useState("");
  const [activeCat, setActiveCat] = useState<string>("all");
  const [openProduct, setOpenProduct] = useState<any | null>(null);
  const [showCart, setShowCart] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [obsGeral, setObsGeral] = useState("");
  const [confirmed, setConfirmed] = useState<{ id: string; numero: number; total: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["public-menu", slug, numeroMesa],
    queryFn: async () => {
      const { data: rest } = await supabase.from("restaurants").select("*").eq("slug", slug).maybeSingle();
      if (!rest) return null;
      const [{ data: feat }, { data: cats }, { data: prods }, { data: tbl }] = await Promise.all([
        supabase.from("features").select("*").eq("restaurant_id", rest.id).maybeSingle(),
        supabase.from("categories").select("*").eq("restaurant_id", rest.id).order("ordem"),
        supabase.from("products").select("*").eq("restaurant_id", rest.id),
        supabase.from("tables").select("*").eq("restaurant_id", rest.id).eq("numero", numeroMesa).maybeSingle(),
      ]);
      return { rest, feat, cats: cats ?? [], prods: prods ?? [], tbl };
    },
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.prods.filter((p: any) => {
      if (activeCat !== "all" && p.category_id !== activeCat) return false;
      if (query && !(`${p.nome} ${p.descricao ?? ""}`.toLowerCase().includes(query.toLowerCase()))) return false;
      return true;
    });
  }, [data, activeCat, query]);

  if (isLoading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!data?.rest) return <ScreenMsg title="Cardápio indisponível" msg="Restaurante não encontrado." />;

  const r = data.rest as any;
  if (r.status === "bloqueado") return <ScreenMsg title="Cardápio temporariamente indisponível" msg={r.nome} logo={r.logo_url} />;
  if (!data.tbl || !data.tbl.ativo) return <ScreenMsg title="Mesa indisponível" msg="Esta mesa não está disponível no momento." logo={r.logo_url} />;

  // hours check
  const now = new Date();
  const today = DAY_INDEX_TO_KEY[now.getDay()];
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const isOpen = r.dias_funcionamento?.includes(today) && hhmm >= (r.horario_abertura ?? "00:00") && hhmm <= (r.horario_fechamento ?? "23:59");
  if (!isOpen) return <ScreenMsg title="Estamos fechados" msg={`Horário: ${r.horario_abertura} – ${r.horario_fechamento}`} logo={r.logo_url} />;

  const planoCompleto = r.plano === "completo";
  const canOrder = planoCompleto && data.feat?.pedido_direto;
  const canCallWaiter = data.feat?.chamar_garcom;
  const taxaPct = data.feat?.taxa_servico ? Number(data.feat.percentual_taxa) : 0;

  const subtotal = cart.reduce((a, i) => a + i.preco_unitario * i.quantidade, 0);
  const taxa = +(subtotal * taxaPct / 100).toFixed(2);
  const total = subtotal + taxa;

  const addToCart = (p: any, qty: number, obs: string) => {
    setCart([...cart, { product_id: p.id, nome_produto: p.nome, preco_unitario: Number(p.preco), quantidade: qty, observacao: obs }]);
    setOpenProduct(null);
  };
  const updateQty = (i: number, q: number) => {
    if (q <= 0) setCart(cart.filter((_, idx) => idx !== i));
    else setCart(cart.map((c, idx) => idx === i ? { ...c, quantidade: q } : c));
  };

  const callWaiter = async () => {
    if (!data?.tbl) return;
    const { error } = await supabase.from("waiter_calls").insert({ restaurant_id: r.id, table_id: data.tbl.id });
    if (error) return toast.error(error.message);
    toast.success("Garçom chamado! Aguarde na mesa.");
  };

  const submit = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    const { data: res, error } = await supabase.rpc("create_order", {
      _restaurant_id: r.id,
      _table_id: data.tbl!.id,
      _items: cart as any,
      _observacao_geral: obsGeral || undefined,
    });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    const out = res as any;
    setConfirmed({ id: out.order_id, numero: out.numero_pedido, total: out.total });
    setCart([]); setObsGeral(""); setShowCart(false);
  };

  // realtime: refresh menu when products change
  useEffect(() => {
    if (!r?.id) return;
    const ch = supabase.channel(`menu-${r.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "products", filter: `restaurant_id=eq.${r.id}` },
        () => qc.invalidateQueries({ queryKey: ["public-menu", slug, numeroMesa] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [r?.id, qc, slug, numeroMesa]);

  if (confirmed) {
    return <Confirmation confirmed={confirmed} restaurantId={r.id} canRate={!!data.feat?.avaliacao} onClose={() => setConfirmed(null)} />;
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="text-white" style={{ background: `linear-gradient(135deg, ${r.cor_primaria}, ${r.cor_secundaria})` }}>
        <div className="px-5 pt-6 pb-4 text-center">
          {r.logo_url ? <img src={r.logo_url} className="mx-auto h-16 w-16 rounded-full object-cover bg-white/20" /> : <ChefHat className="mx-auto h-12 w-12" />}
          <h1 className="mt-3 text-2xl font-bold">{r.nome}</h1>
          {r.mensagem_boas_vindas && <p className="mt-1 text-sm opacity-90">{r.mensagem_boas_vindas}</p>}
          <div className="mt-2 text-xs opacity-90">{r.horario_abertura} – {r.horario_fechamento} · {r.cidade}</div>
        </div>
        <div className="flex items-center justify-between border-t border-white/20 px-5 py-3">
          <div className="text-sm font-medium">Mesa {numeroMesa}</div>
          {canCallWaiter && <button onClick={callWaiter} className="flex items-center gap-1 rounded-md bg-white/20 px-3 py-1.5 text-xs font-medium"><Bell className="h-3.5 w-3.5" /> Chamar garçom</button>}
        </div>
      </header>

      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b">
        <div className="p-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar prato..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto px-3 pb-3">
          <CatPill active={activeCat === "all"} onClick={() => setActiveCat("all")} color={r.cor_primaria}>Todos</CatPill>
          {data.cats.map((c: any) => (
            <CatPill key={c.id} active={activeCat === c.id} onClick={() => setActiveCat(c.id)} color={r.cor_primaria}>{c.nome}</CatPill>
          ))}
        </div>
      </div>

      <div className="space-y-3 p-3">
        {filtered.length === 0 && <div className="py-12 text-center text-muted-foreground">Nenhum prato encontrado</div>}
        {filtered.map((p: any) => (
          <button key={p.id} onClick={() => setOpenProduct(p)} className={`flex w-full gap-3 rounded-lg border bg-card p-3 text-left transition hover:shadow-sm ${!p.disponivel ? "opacity-60" : ""}`}>
            {p.foto_url ? <img src={p.foto_url} className="h-20 w-20 rounded-md object-cover" /> : <div className="h-20 w-20 rounded-md bg-muted" />}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold">{p.nome}</div>
                {p.tag !== "nenhuma" && <span className="shrink-0 rounded bg-primary-light px-1.5 py-0.5 text-[10px] font-medium uppercase" style={{ color: r.cor_primaria }}>{p.tag}</span>}
              </div>
              <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.descricao}</div>
              <div className="mt-2 flex items-center justify-between">
                <div className="font-bold" style={{ color: r.cor_primaria }}>{fmtBRL(p.preco)}</div>
                {!p.disponivel ? <span className="text-xs text-destructive">Esgotado</span> :
                  canOrder && <span className="flex h-7 w-7 items-center justify-center rounded-full text-white" style={{ background: r.cor_primaria }}><Plus className="h-4 w-4" /></span>}
              </div>
            </div>
          </button>
        ))}
      </div>

      {openProduct && <ProductSheet p={openProduct} canOrder={canOrder && openProduct.disponivel} onClose={() => setOpenProduct(null)} onAdd={addToCart} color={r.cor_primaria} />}

      {canOrder && cart.length > 0 && !showCart && (
        <button onClick={() => setShowCart(true)} className="fixed bottom-0 left-0 right-0 flex items-center justify-between p-4 text-white shadow-lg" style={{ background: r.cor_primaria }}>
          <span className="flex items-center gap-2 font-medium"><ShoppingCart className="h-5 w-5" /> {cart.length} item(s)</span>
          <span className="font-bold">{fmtBRL(subtotal + (taxaPct ? subtotal * taxaPct / 100 : 0))}</span>
          <span className="rounded-md bg-white/20 px-3 py-1 text-sm">Ver pedido</span>
        </button>
      )}

      {showCart && (
        <div className="fixed inset-0 z-30 bg-background overflow-y-auto pb-32">
          <div className="sticky top-0 flex items-center gap-3 border-b bg-card p-4">
            <button onClick={() => setShowCart(false)}><X className="h-5 w-5" /></button>
            <h2 className="font-bold">Seu pedido</h2>
          </div>
          <div className="space-y-3 p-4">
            {cart.map((c, i) => (
              <div key={i} className="rounded-lg border bg-card p-3">
                <div className="flex justify-between">
                  <div className="flex-1">
                    <div className="font-medium">{c.nome_produto}</div>
                    {c.observacao && <div className="text-xs text-muted-foreground">{c.observacao}</div>}
                  </div>
                  <div className="font-bold">{fmtBRL(c.preco_unitario * c.quantidade)}</div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => updateQty(i, c.quantidade - 1)}><Minus className="h-3 w-3" /></Button>
                  <span className="w-8 text-center">{c.quantidade}</span>
                  <Button size="sm" variant="secondary" onClick={() => updateQty(i, c.quantidade + 1)}><Plus className="h-3 w-3" /></Button>
                </div>
              </div>
            ))}
            <Textarea placeholder="Observação geral do pedido" value={obsGeral} onChange={(e) => setObsGeral(e.target.value)} />
            <div className="rounded-lg border bg-card p-3 text-sm">
              <Row k="Subtotal" v={fmtBRL(subtotal)} />
              {taxaPct > 0 && <Row k={`Taxa de serviço (${taxaPct}%)`} v={fmtBRL(taxa)} />}
              <Row k="Total" v={fmtBRL(total)} bold />
            </div>
            <div className="space-y-2">
              <Button className="w-full" style={{ background: r.cor_primaria }} onClick={submit} disabled={submitting}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Confirmar pedido
              </Button>
              <Button className="w-full" variant="secondary" onClick={() => setShowCart(false)}>Adicionar mais itens</Button>
            </div>
          </div>
        </div>
      )}

      {r.informacoes_rodape && <footer className="px-5 py-6 text-center text-xs text-muted-foreground">{r.informacoes_rodape}</footer>}
    </div>
  );
}

function ScreenMsg({ title, msg, logo }: { title: string; msg: string; logo?: string | null }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="text-center">
        {logo && <img src={logo} className="mx-auto h-16 w-16 rounded-full object-cover" />}
        <h1 className="mt-4 text-xl font-bold">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{msg}</p>
      </div>
    </div>
  );
}

function CatPill({ active, onClick, children, color }: any) {
  return (
    <button onClick={onClick} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${active ? "text-white" : "bg-card text-muted-foreground"}`}
      style={active ? { background: color, borderColor: color } : {}}>
      {children}
    </button>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return <div className={`flex justify-between py-1 ${bold ? "border-t pt-2 mt-2 font-bold text-base" : ""}`}><span className={bold ? "" : "text-muted-foreground"}>{k}</span><span>{v}</span></div>;
}

function ProductSheet({ p, canOrder, onClose, onAdd, color }: any) {
  const [qty, setQty] = useState(1);
  const [obs, setObs] = useState("");
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/50" onClick={onClose}>
      <div className="w-full max-h-[90vh] overflow-y-auto rounded-t-2xl bg-card animate-in slide-in-from-bottom" onClick={(e) => e.stopPropagation()}>
        <div className="relative">
          {p.foto_url && <img src={p.foto_url} className="h-48 w-full object-cover" />}
          <button onClick={onClose} className="absolute right-3 top-3 rounded-full bg-white p-1.5 shadow"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5">
          <h2 className="text-xl font-bold">{p.nome}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{p.descricao}</p>
          <div className="mt-3 text-2xl font-bold" style={{ color }}>{fmtBRL(p.preco)}</div>
          {canOrder && (
            <>
              <Textarea className="mt-4" placeholder="Ex: sem cebola, ponto da carne..." value={obs} onChange={(e) => setObs(e.target.value)} />
              <div className="mt-4 flex items-center justify-center gap-4">
                <Button variant="secondary" size="icon" onClick={() => setQty(Math.max(1, qty - 1))}><Minus className="h-4 w-4" /></Button>
                <span className="w-12 text-center text-xl font-bold">{qty}</span>
                <Button variant="secondary" size="icon" onClick={() => setQty(qty + 1)}><Plus className="h-4 w-4" /></Button>
              </div>
              <Button className="mt-4 w-full" style={{ background: color }} onClick={() => onAdd(p, qty, obs)}>
                Adicionar — {fmtBRL(Number(p.preco) * qty)}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Confirmation({ confirmed, restaurantId, canRate, onClose }: { confirmed: { id: string; numero: number; total: number }; restaurantId: string; canRate: boolean; onClose: () => void }) {
  const [nota, setNota] = useState(0);
  const [coment, setComent] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!nota) return toast.error("Escolha uma nota");
    setSending(true);
    const { error } = await supabase.from("ratings").insert({
      restaurant_id: restaurantId, order_id: confirmed.id, nota, comentario: coment || null,
    });
    setSending(false);
    if (error) return toast.error(error.message);
    setSent(true);
    toast.success("Obrigado pela avaliação!");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm rounded-lg border bg-card p-8 text-center">
        <CheckCircle2 className="mx-auto h-16 w-16 text-success animate-in zoom-in" />
        <h1 className="mt-4 text-2xl font-bold">Pedido confirmado!</h1>
        <div className="mt-4 text-5xl font-black text-primary">#{confirmed.numero}</div>
        <div className="mt-2 text-lg font-semibold">{fmtBRL(confirmed.total)}</div>
        <div className="mt-1 text-sm text-muted-foreground">Aguardando preparo</div>

        {canRate && !sent && (
          <form onSubmit={send} className="mt-6 border-t pt-4">
            <div className="text-sm font-medium">Como foi seu pedido?</div>
            <div className="mt-3 flex justify-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" onClick={() => setNota(n)}>
                  <Star className={`h-8 w-8 ${n <= nota ? "fill-warning text-warning" : "text-muted-foreground"}`} />
                </button>
              ))}
            </div>
            <Textarea className="mt-3" placeholder="Comentário (opcional)" value={coment} onChange={(e) => setComent(e.target.value)} />
            <Button type="submit" className="mt-3 w-full" disabled={sending || !nota}>{sending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Enviar avaliação</Button>
          </form>
        )}
        {sent && <div className="mt-4 text-sm text-success">★ Avaliação enviada</div>}

        <Button className="mt-6 w-full" variant="secondary" onClick={onClose}>Fazer novo pedido</Button>
      </div>
    </div>
  );
}

