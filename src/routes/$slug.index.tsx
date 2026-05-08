import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { getPublicMenu } from "@/lib/public.functions";
import { brl } from "@/lib/format";
import { Search, Loader2 } from "lucide-react";

export const Route = createFileRoute("/$slug/")({
  head: ({ params }) => ({ meta: [{ title: `Cardápio — ${params.slug}` }] }),
  component: MenuPublic,
});

function MenuPublic() {
  const { slug } = Route.useParams();
  const fn = useServerFn(getPublicMenu);
  const { data, isLoading } = useQuery({ queryKey: ["menu", slug], queryFn: () => fn({ data: { slug } }) });
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);

  const restaurant = data?.restaurant;
  const products = useMemo(() => {
    let list = (data?.products ?? []).filter((p: any) => p.disponivel);
    if (cat) list = list.filter((p: any) => p.category_id === cat);
    if (q) list = list.filter((p: any) => p.nome.toLowerCase().includes(q.toLowerCase()));
    return list;
  }, [data, q, cat]);

  if (isLoading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  if (!restaurant) return <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-8 text-center"><div className="text-2xl font-bold">Restaurante não encontrado</div><Link to="/" className="text-primary text-sm">Voltar</Link></div>;
  if (restaurant.status !== "ativo") return <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-8 text-center"><div className="text-2xl font-bold">Cardápio temporariamente indisponível</div></div>;

  const primary = restaurant.cor_primaria;

  return (
    <div className="min-h-screen bg-background pb-24" style={{ ["--brand" as any]: primary }}>
      <header className="bg-card border-b sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center gap-3">
          {restaurant.logo_url ? <img src={restaurant.logo_url} alt="" className="h-12 w-12 rounded-full object-cover border" />
            : <div className="h-12 w-12 rounded-full flex items-center justify-center text-white font-bold" style={{ background: primary }}>{restaurant.nome[0]}</div>}
          <div className="flex-1">
            <h1 className="font-bold text-lg leading-tight">{restaurant.nome}</h1>
            {restaurant.mensagem_boas_vindas && <p className="text-xs text-muted-foreground line-clamp-1">{restaurant.mensagem_boas_vindas}</p>}
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-4 sticky top-[72px] z-20 bg-background">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar..." className="w-full pl-10 pr-4 py-3 rounded-xl border bg-card text-sm" />
        </div>
        <div className="flex gap-2 mt-3 overflow-x-auto pb-1 -mx-1 px-1">
          <button onClick={() => setCat(null)} className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border ${!cat ? "text-white" : "bg-card"}`} style={!cat ? { background: primary, borderColor: primary } : {}}>Todos</button>
          {(data?.categories ?? []).map((c: any) => (
            <button key={c.id} onClick={() => setCat(c.id)} className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border ${cat === c.id ? "text-white" : "bg-card"}`} style={cat === c.id ? { background: primary, borderColor: primary } : {}}>{c.nome}</button>
          ))}
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 mt-4 space-y-3">
        {products.map((p: any) => (
          <article key={p.id} className="rounded-2xl border bg-card overflow-hidden flex">
            <div className="flex-1 p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold leading-tight">{p.nome}</h3>
                {p.tag !== "nenhuma" && <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full text-white" style={{ background: primary }}>{p.tag}</span>}
              </div>
              {p.descricao && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{p.descricao}</p>}
              <div className="font-bold mt-2" style={{ color: primary }}>{brl(Number(p.preco))}</div>
            </div>
            {p.foto_url && <img src={p.foto_url} alt={p.nome} className="w-28 h-28 object-cover m-3 rounded-xl" />}
          </article>
        ))}
        {products.length === 0 && <div className="text-center text-muted-foreground py-12">Nenhum item encontrado.</div>}
      </main>

      {restaurant.informacoes_rodape && (
        <footer className="max-w-3xl mx-auto px-4 mt-8 text-center text-xs text-muted-foreground">
          {restaurant.informacoes_rodape}
        </footer>
      )}
    </div>
  );
}
