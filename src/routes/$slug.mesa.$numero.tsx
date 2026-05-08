import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { getPublicMenu, getTableBySlug, callWaiter, createPublicOrder } from "@/lib/public.functions";
import { brl } from "@/lib/format";
import { Search, Loader2, Plus, Minus, ShoppingCart, Bell, Receipt, X, Check } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/$slug/mesa/$numero")({
  head: ({ params }) => ({ meta: [{ title: `Mesa ${params.numero} — ${params.slug}` }] }),
  component: TablePage,
});

type CartItem = { product_id: string; nome_produto: string; preco_unitario: number; quantidade: number };

function TablePage() {
  const { slug, numero } = Route.useParams();
  const num = Number(numero);
  const mFn = useServerFn(getPublicMenu);
  const tFn = useServerFn(getTableBySlug);
  const cFn = useServerFn(callWaiter);
  const oFn = useServerFn(createPublicOrder);
  const { data, isLoading } = useQuery({ queryKey: ["menu", slug], queryFn: () => mFn({ data: { slug } }) });
  const { data: tData } = useQuery({ queryKey: ["table", slug, num], queryFn: () => tFn({ data: { slug, numero: num } }) });

  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [openCart, setOpenCart] = useState(false);
  const [obs, setObs] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ numero: number } | null>(null);

  const restaurant = data?.restaurant;
  const features = data?.features;
  const table = tData?.table;

  const products = useMemo(() => {
    let list = (data?.products ?? []).filter((p: any) => p.disponivel);
    if (cat) list = list.filter((p: any) => p.category_id === cat);
    if (q) list = list.filter((p: any) => p.nome.toLowerCase().includes(q.toLowerCase()));
    return list;
  }, [data, q, cat]);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!restaurant || restaurant.status !== "ativo") return <Boom msg="Cardápio indisponível" />;
  if (!table) return <Boom msg={`Mesa ${num} não encontrada`} />;

  const primary = restaurant.cor_primaria;
  const total = cart.reduce((s, i) => s + i.preco_unitario * i.quantidade, 0);
  const taxa = features?.taxa_servico ? total * Number(features.percentual_taxa) / 100 : 0;
  const allowOrder = features?.pedido_direto && restaurant.plano !== "basico";

  function add(p: any) {
    setCart((c) => {
      const ex = c.find((x) => x.product_id === p.id);
      if (ex) return c.map((x) => x.product_id === p.id ? { ...x, quantidade: x.quantidade + 1 } : x);
      return [...c, { product_id: p.id, nome_produto: p.nome, preco_unitario: Number(p.preco), quantidade: 1 }];
    });
  }
  function dec(id: string) {
    setCart((c) => c.flatMap((x) => x.product_id !== id ? [x] : x.quantidade > 1 ? [{ ...x, quantidade: x.quantidade - 1 }] : []));
  }

  async function call(type: "chamar_garcom" | "pedir_conta") {
    try { await cFn({ data: { restaurant_id: restaurant!.id, table_id: table!.id, type } }); toast.success(type === "chamar_garcom" ? "Garçom a caminho" : "Conta solicitada"); }
    catch (e: any) { toast.error(e?.message || "Erro"); }
  }

  async function submit() {
    setSending(true);
    try {
      const r = await oFn({ data: { restaurant_id: restaurant!.id, table_id: table!.id, observacao_geral: obs || null,
        items: cart.map((c) => ({ ...c, observacao: null })) } });
      setDone({ numero: r.numero_pedido });
      setCart([]); setObs(""); setOpenCart(false);
    } catch (e: any) { toast.error(e?.message || "Falha"); }
    finally { setSending(false); }
  }

  return (
    <div className="min-h-screen bg-background pb-32">
      <header className="bg-card border-b sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          {restaurant.logo_url ? <img src={restaurant.logo_url} alt="" className="h-12 w-12 rounded-full object-cover border" />
            : <div className="h-12 w-12 rounded-full flex items-center justify-center text-white font-bold" style={{ background: primary }}>{restaurant.nome[0]}</div>}
          <div className="flex-1">
            <h1 className="font-bold text-lg leading-tight">{restaurant.nome}</h1>
            <p className="text-xs text-muted-foreground">Mesa {num}</p>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar..." className="w-full pl-10 pr-4 py-3 rounded-xl border bg-card text-sm" />
        </div>
        <div className="flex gap-2 mt-3 overflow-x-auto pb-1 -mx-1 px-1">
          <Chip active={!cat} onClick={() => setCat(null)} color={primary}>Todos</Chip>
          {(data?.categories ?? []).map((c: any) => (
            <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)} color={primary}>{c.nome}</Chip>
          ))}
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 mt-4 space-y-3">
        {products.map((p: any) => {
          const inCart = cart.find((c) => c.product_id === p.id);
          return (
            <article key={p.id} className="rounded-2xl border bg-card overflow-hidden flex">
              <div className="flex-1 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold leading-tight">{p.nome}</h3>
                  {p.tag !== "nenhuma" && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full text-white" style={{ background: primary }}>{p.tag}</span>}
                </div>
                {p.descricao && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{p.descricao}</p>}
                <div className="flex items-center justify-between mt-2">
                  <div className="font-bold" style={{ color: primary }}>{brl(Number(p.preco))}</div>
                  {allowOrder && (
                    inCart ? (
                      <div className="flex items-center gap-2">
                        <button onClick={() => dec(p.id)} className="h-7 w-7 rounded-full border flex items-center justify-center"><Minus className="h-3.5 w-3.5" /></button>
                        <span className="font-semibold w-5 text-center">{inCart.quantidade}</span>
                        <button onClick={() => add(p)} className="h-7 w-7 rounded-full text-white flex items-center justify-center" style={{ background: primary }}><Plus className="h-3.5 w-3.5" /></button>
                      </div>
                    ) : (
                      <button onClick={() => add(p)} className="h-8 w-8 rounded-full text-white flex items-center justify-center" style={{ background: primary }}><Plus className="h-4 w-4" /></button>
                    )
                  )}
                </div>
              </div>
              {p.foto_url && <img src={p.foto_url} alt={p.nome} className="w-28 h-28 object-cover m-3 rounded-xl" />}
            </article>
          );
        })}
        {products.length === 0 && <div className="text-center text-muted-foreground py-12">Nenhum item.</div>}
      </main>

      {/* Floating actions */}
      <div className="fixed bottom-0 inset-x-0 z-40 bg-card border-t p-3 max-w-3xl mx-auto">
        <div className="flex gap-2">
          {features?.chamar_garcom && (
            <button onClick={() => call("chamar_garcom")} className="flex-1 inline-flex items-center justify-center gap-2 border rounded-xl py-3 text-sm font-semibold hover:bg-muted">
              <Bell className="h-4 w-4" /> Garçom
            </button>
          )}
          {features?.pedir_conta && (
            <button onClick={() => call("pedir_conta")} className="flex-1 inline-flex items-center justify-center gap-2 border rounded-xl py-3 text-sm font-semibold hover:bg-muted">
              <Receipt className="h-4 w-4" /> Conta
            </button>
          )}
          {allowOrder && cart.length > 0 && (
            <button onClick={() => setOpenCart(true)} className="flex-[2] inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white" style={{ background: primary }}>
              <ShoppingCart className="h-4 w-4" /> {cart.reduce((s, i) => s + i.quantidade, 0)} • {brl(total)}
            </button>
          )}
        </div>
      </div>

      {openCart && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setOpenCart(false)}>
          <div className="bg-card w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b sticky top-0 bg-card">
              <h2 className="font-bold">Seu pedido — Mesa {num}</h2>
              <button onClick={() => setOpenCart(false)} className="p-1 hover:bg-muted rounded"><X className="h-4 w-4" /></button>
            </div>
            <div className="p-4 space-y-3">
              {cart.map((c) => (
                <div key={c.product_id} className="flex items-center gap-3 text-sm">
                  <div className="flex-1">
                    <div className="font-medium">{c.nome_produto}</div>
                    <div className="text-xs text-muted-foreground">{brl(c.preco_unitario)}</div>
                  </div>
                  <button onClick={() => dec(c.product_id)} className="h-7 w-7 rounded-full border flex items-center justify-center"><Minus className="h-3.5 w-3.5" /></button>
                  <span className="font-semibold w-5 text-center">{c.quantidade}</span>
                  <button onClick={() => add({ id: c.product_id, nome: c.nome_produto, preco: c.preco_unitario })}
                    className="h-7 w-7 rounded-full text-white flex items-center justify-center" style={{ background: primary }}><Plus className="h-3.5 w-3.5" /></button>
                </div>
              ))}
              <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={2} placeholder="Observação (opcional)"
                className="w-full px-3 py-2 rounded-lg border bg-card text-sm" />
              <div className="border-t pt-3 space-y-1 text-sm">
                <Row label="Subtotal" value={brl(total)} />
                {features?.taxa_servico && <Row label={`Taxa ${features.percentual_taxa}%`} value={brl(taxa)} />}
                <Row label="Total" value={brl(total + taxa)} bold />
              </div>
              <button disabled={sending} onClick={submit}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white disabled:opacity-50" style={{ background: primary }}>
                {sending && <Loader2 className="h-4 w-4 animate-spin" />} Enviar pedido
              </button>
            </div>
          </div>
        </div>
      )}

      {done && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setDone(null)}>
          <div className="bg-card rounded-2xl p-8 text-center max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="h-14 w-14 rounded-full bg-success-light text-success mx-auto flex items-center justify-center"><Check className="h-7 w-7" /></div>
            <h2 className="text-xl font-bold mt-4">Pedido enviado!</h2>
            <p className="text-sm text-muted-foreground mt-1">Pedido #{done.numero}. Aguarde, sua comanda já está na cozinha.</p>
            <button onClick={() => setDone(null)} className="mt-4 w-full text-white rounded-xl py-2.5 font-semibold" style={{ background: primary }}>Continuar</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Boom({ msg }: { msg: string }) {
  return <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-8 text-center"><div className="text-2xl font-bold">{msg}</div><Link to="/" className="text-primary text-sm">Voltar ao início</Link></div>;
}
function Chip({ children, active, onClick, color }: any) {
  return <button onClick={onClick} className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border ${active ? "text-white" : "bg-card"}`} style={active ? { background: color, borderColor: color } : {}}>{children}</button>;
}
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return <div className={`flex justify-between ${bold ? "font-bold text-base" : "text-muted-foreground"}`}><span>{label}</span><span>{value}</span></div>;
}
