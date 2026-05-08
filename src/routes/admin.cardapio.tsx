import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AdminLayout } from "@/components/admin/layout";
import {
  listCategories, upsertCategory, deleteCategory,
  listProducts, upsertProduct, deleteProduct, toggleProductAvailability,
  getMyRestaurant,
} from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { brl } from "@/lib/format";
import { Plus, Pencil, Trash2, Upload, Loader2, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/cardapio")({
  head: () => ({ meta: [{ title: "Cardápio — Restaurante" }] }),
  component: () => <AdminLayout><Page /></AdminLayout>,
});

const TAGS = ["nenhuma", "popular", "novo", "vegano", "light", "chef", "promocao"];

function Page() {
  const qc = useQueryClient();
  const cFn = useServerFn(listCategories);
  const pFn = useServerFn(listProducts);
  const upC = useServerFn(upsertCategory);
  const delC = useServerFn(deleteCategory);
  const upP = useServerFn(upsertProduct);
  const delP = useServerFn(deleteProduct);
  const togP = useServerFn(toggleProductAvailability);
  const rFn = useServerFn(getMyRestaurant);
  const { data: r } = useQuery({ queryKey: ["my-rest"], queryFn: () => rFn() });
  const { data: cats } = useQuery({ queryKey: ["cats"], queryFn: () => cFn() });
  const { data: prods } = useQuery({ queryKey: ["prods"], queryFn: () => pFn() });

  const [openCat, setOpenCat] = useState<any>(null);
  const [openProd, setOpenProd] = useState<any>(null);
  const [filter, setFilter] = useState<string>("");

  const categories = cats?.categories ?? [];
  const products = (prods?.products ?? []).filter((p: any) => !filter || p.category_id === filter);

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Cardápio</h1>
        <div className="flex gap-2">
          <button onClick={() => setOpenCat({ nome: "", icone: "utensils", ordem: categories.length })}
            className="inline-flex items-center gap-2 border px-3 py-2 rounded-lg text-sm font-medium hover:bg-muted">
            <Plus className="h-4 w-4" /> Categoria
          </button>
          <button onClick={() => setOpenProd({ nome: "", preco: 0, tag: "nenhuma", disponivel: true, descricao: "", category_id: categories[0]?.id ?? null, foto_url: null })}
            disabled={!categories.length}
            className="inline-flex items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground px-3 py-2 rounded-lg text-sm font-semibold disabled:opacity-50">
            <Plus className="h-4 w-4" /> Produto
          </button>
        </div>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        <button onClick={() => setFilter("")} className={`px-3 py-1.5 rounded-full text-sm border ${!filter ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>Todos</button>
        {categories.map((c: any) => (
          <div key={c.id} className="inline-flex">
            <button onClick={() => setFilter(c.id)} className={`px-3 py-1.5 rounded-l-full text-sm border ${filter === c.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{c.nome}</button>
            <button onClick={() => setOpenCat(c)} className="px-2 border-y hover:bg-muted text-muted-foreground"><Pencil className="h-3.5 w-3.5" /></button>
            <button onClick={async () => { if (confirm("Excluir categoria?")) { await delC({ data: { id: c.id } }); qc.invalidateQueries(); } }}
              className="px-2 border rounded-r-full hover:bg-destructive-light text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map((p: any) => (
          <div key={p.id} className="rounded-xl border bg-card overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-muted relative">
              {p.foto_url ? <img src={p.foto_url} alt={p.nome} className="w-full h-full object-cover" />
                : <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">Sem foto</div>}
              {!p.disponivel && <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white font-bold">Indisponível</div>}
              {p.tag !== "nenhuma" && <span className="absolute top-2 left-2 bg-primary text-primary-foreground text-xs font-bold px-2 py-0.5 rounded-full capitalize">{p.tag}</span>}
            </div>
            <div className="p-4 flex-1 flex flex-col">
              <div className="flex justify-between gap-2">
                <div className="font-semibold text-sm">{p.nome}</div>
                <div className="font-bold text-primary text-sm whitespace-nowrap">{brl(Number(p.preco))}</div>
              </div>
              {p.descricao && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{p.descricao}</p>}
              <div className="text-xs text-muted-foreground mt-1">{p.categories?.nome}</div>
              <div className="flex gap-2 mt-3 pt-3 border-t">
                <button onClick={async () => { await togP({ data: { id: p.id, disponivel: !p.disponivel } }); qc.invalidateQueries({ queryKey: ["prods"] }); }}
                  className="text-xs flex-1 border rounded-lg py-1.5 hover:bg-muted">{p.disponivel ? "Desativar" : "Ativar"}</button>
                <button onClick={() => setOpenProd(p)} className="text-xs border rounded-lg p-1.5 hover:bg-muted"><Pencil className="h-3.5 w-3.5" /></button>
                <button onClick={async () => { if (confirm("Excluir?")) { await delP({ data: { id: p.id } }); qc.invalidateQueries({ queryKey: ["prods"] }); } }}
                  className="text-xs border rounded-lg p-1.5 hover:bg-destructive-light text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          </div>
        ))}
        {products.length === 0 && <div className="col-span-full text-center text-muted-foreground py-16">Nenhum produto.</div>}
      </div>

      {openCat && (
        <Modal onClose={() => setOpenCat(null)} title={openCat.id ? "Editar categoria" : "Nova categoria"}>
          <CategoryForm value={openCat} onSave={async (v: any) => {
            await upC({ data: v }); toast.success("Categoria salva"); qc.invalidateQueries({ queryKey: ["cats"] }); setOpenCat(null);
          }} />
        </Modal>
      )}
      {openProd && (
        <Modal onClose={() => setOpenProd(null)} title={openProd.id ? "Editar produto" : "Novo produto"}>
          <ProductForm value={openProd} categories={categories} restaurantId={r?.restaurant?.id} onSave={async (v: any) => {
            await upP({ data: v }); toast.success("Produto salvo"); qc.invalidateQueries({ queryKey: ["prods"] }); setOpenProd(null);
          }} />
        </Modal>
      )}
    </div>
  );
}

function Modal({ children, onClose, title }: any) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card rounded-2xl w-full max-w-lg max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-bold text-lg">{title}</h2>
          <button onClick={onClose} className="p-1 hover:bg-muted rounded"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

function CategoryForm({ value, onSave }: any) {
  const [v, setV] = useState(value);
  const [loading, setLoading] = useState(false);
  return (
    <form onSubmit={async (e) => { e.preventDefault(); setLoading(true); try { await onSave(v); } finally { setLoading(false); } }} className="space-y-3">
      <Field label="Nome" value={v.nome} onChange={(x: string) => setV({ ...v, nome: x })} required />
      <Field label="Ícone (lucide)" value={v.icone} onChange={(x: string) => setV({ ...v, icone: x })} />
      <button disabled={loading} className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg font-semibold disabled:opacity-50 inline-flex justify-center items-center gap-2">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
      </button>
    </form>
  );
}

function ProductForm({ value, categories, restaurantId, onSave }: any) {
  const [v, setV] = useState(value);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function uploadFoto(file: File) {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `restaurants/${restaurantId}/products/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("restaurant-assets").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("restaurant-assets").getPublicUrl(path);
      setV({ ...v, foto_url: data.publicUrl });
    } catch (e: any) { toast.error(e?.message || "Falha"); }
    finally { setUploading(false); }
  }

  return (
    <form onSubmit={async (e) => { e.preventDefault(); setLoading(true); try {
      await onSave({ ...v, preco: Number(v.preco) });
    } finally { setLoading(false); } }} className="space-y-3">
      <label className="block">
        <span className="text-xs font-medium text-muted-foreground">Foto</span>
        <label className="mt-1 block aspect-[4/3] rounded-lg border-2 border-dashed cursor-pointer overflow-hidden bg-muted/30 hover:border-primary transition relative">
          {v.foto_url ? <img src={v.foto_url} alt="" className="w-full h-full object-cover" />
            : <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground text-xs gap-1">
                {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                Enviar foto
              </div>}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadFoto(e.target.files[0])} />
        </label>
      </label>
      <Field label="Nome" value={v.nome} onChange={(x: string) => setV({ ...v, nome: x })} required />
      <div>
        <span className="text-xs font-medium text-muted-foreground">Descrição</span>
        <textarea value={v.descricao || ""} onChange={(e) => setV({ ...v, descricao: e.target.value })}
          className="mt-1 w-full px-3 py-2 rounded-lg border bg-card text-sm" rows={2} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Preço" type="number" value={v.preco} onChange={(x: string) => setV({ ...v, preco: x })} required />
        <div>
          <span className="text-xs font-medium text-muted-foreground">Categoria</span>
          <select value={v.category_id ?? ""} onChange={(e) => setV({ ...v, category_id: e.target.value })}
            className="mt-1 w-full px-3 py-2 rounded-lg border bg-card text-sm">
            {categories.map((c: any) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className="text-xs font-medium text-muted-foreground">Tag</span>
          <select value={v.tag} onChange={(e) => setV({ ...v, tag: e.target.value })}
            className="mt-1 w-full px-3 py-2 rounded-lg border bg-card text-sm capitalize">
            {TAGS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 mt-6">
          <input type="checkbox" checked={v.disponivel} onChange={(e) => setV({ ...v, disponivel: e.target.checked })} />
          Disponível
        </label>
      </div>
      <button disabled={loading} className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg font-semibold disabled:opacity-50 inline-flex justify-center items-center gap-2">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />} Salvar
      </button>
    </form>
  );
}

function Field({ label, value, onChange, type = "text", required }: any) {
  return (
    <div>
      <span className="text-xs font-medium text-muted-foreground">{label}{required && <span className="text-destructive ml-0.5">*</span>}</span>
      <input type={type} value={value ?? ""} required={required} onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2 rounded-lg border bg-card text-sm" />
    </div>
  );
}
