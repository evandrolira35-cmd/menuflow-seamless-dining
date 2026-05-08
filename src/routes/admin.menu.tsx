import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Search, Upload, Trash2, Loader2 } from "lucide-react";
import { fmtBRL } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/menu")({ component: () => <AdminLayout><Menu /></AdminLayout> });

const TAGS = [
  { v: "nenhuma", l: "Nenhuma" },
  { v: "popular", l: "Popular" },
  { v: "novo", l: "Novo" },
  { v: "vegano", l: "Vegano" },
  { v: "light", l: "Light" },
  { v: "chef", l: "Chef" },
];

function Menu() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id!;
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("todos");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [editing, setEditing] = useState<any | null>(null);

  const { data: cats = [] } = useQuery({
    queryKey: ["admin-cats", restaurantId],
    queryFn: async () => (await supabase.from("categories").select("*").eq("restaurant_id", restaurantId).order("ordem")).data ?? [],
  });

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["admin-products", restaurantId],
    queryFn: async () => (await supabase.from("products").select("*").eq("restaurant_id", restaurantId).order("nome")).data ?? [],
  });

  const filtered = products.filter((p: any) => {
    if (catFilter !== "todos" && p.category_id !== catFilter) return false;
    if (statusFilter === "disponivel" && !p.disponivel) return false;
    if (statusFilter === "indisponivel" && p.disponivel) return false;
    if (search && !p.nome.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const toggle = async (id: string, v: boolean) => {
    const { error } = await supabase.from("products").update({ disponivel: v }).eq("id", id);
    if (error) toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["admin-products", restaurantId] });
  };
  const remove = async (id: string) => {
    if (!confirm("Excluir este prato?")) return;
    await supabase.from("products").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-products", restaurantId] });
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar prato..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={catFilter} onValueChange={setCatFilter}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas categorias</SelectItem>
            {cats.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="disponivel">Disponíveis</SelectItem>
            <SelectItem value="indisponivel">Indisponíveis</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={() => setEditing({})}><Plus className="mr-1 h-4 w-4" /> Novo prato</Button>
      </div>

      <div className="rounded-lg border bg-card">
        {isLoading ? <div className="p-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div> :
        filtered.length === 0 ? <div className="p-8 text-center text-muted-foreground">Nenhum prato cadastrado.</div> : (
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-muted-foreground"><tr>
              <th className="px-4 py-2">Foto</th><th className="px-4 py-2">Nome</th><th className="px-4 py-2">Preço</th><th className="px-4 py-2">Tag</th><th className="px-4 py-2">Disponível</th><th></th>
            </tr></thead>
            <tbody>
              {filtered.map((p: any) => (
                <tr key={p.id} className="border-b last:border-0">
                  <td className="px-4 py-2">{p.foto_url ? <img src={p.foto_url} className="h-10 w-10 rounded object-cover" /> : <div className="h-10 w-10 rounded bg-muted" />}</td>
                  <td className="px-4 py-2">
                    <div className="font-medium">{p.nome}</div>
                    <div className="text-xs text-muted-foreground">{cats.find((c: any) => c.id === p.category_id)?.nome ?? "—"}</div>
                  </td>
                  <td className="px-4 py-2">{fmtBRL(p.preco)}</td>
                  <td className="px-4 py-2 text-xs">{p.tag !== "nenhuma" ? p.tag : "—"}</td>
                  <td className="px-4 py-2"><Switch checked={p.disponivel} onCheckedChange={(v) => toggle(p.id, v)} /></td>
                  <td className="px-4 py-2 text-right">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>Editar</Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && <ProductForm product={editing} cats={cats as any[]} restaurantId={restaurantId} onClose={() => { setEditing(null); qc.invalidateQueries({ queryKey: ["admin-products", restaurantId] }); }} />}
    </div>
  );
}

function ProductForm({ product, cats, restaurantId, onClose }: any) {
  const isEdit = !!product?.id;
  const [form, setForm] = useState({
    nome: product?.nome ?? "",
    descricao: product?.descricao ?? "",
    preco: product?.preco ?? 0,
    category_id: product?.category_id ?? cats[0]?.id ?? null,
    tag: product?.tag ?? "nenhuma",
    disponivel: product?.disponivel ?? true,
    foto_url: product?.foto_url ?? null,
  });
  const [saving, setSaving] = useState(false);

  const upload = async (file: File) => {
    const path = `${restaurantId}/products/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("restaurant-assets").upload(path, file);
    if (error) return toast.error(error.message);
    const { data } = supabase.storage.from("restaurant-assets").getPublicUrl(path);
    setForm({ ...form, foto_url: data.publicUrl });
  };

  const save = async () => {
    if (!form.nome || !form.category_id) return toast.error("Nome e categoria são obrigatórios");
    setSaving(true);
    const payload = { ...form, restaurant_id: restaurantId, preco: Number(form.preco) };
    const { error } = isEdit
      ? await supabase.from("products").update(payload).eq("id", product.id)
      : await supabase.from("products").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Prato salvo");
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>{isEdit ? "Editar prato" : "Novo prato"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label>Foto</Label>
            <div className="mt-1">
              {form.foto_url ? (
                <div className="relative">
                  <img src={form.foto_url} className="h-40 w-full rounded-md object-cover" />
                  <Button size="sm" variant="secondary" className="absolute right-2 top-2" onClick={() => setForm({ ...form, foto_url: null })}>Remover</Button>
                </div>
              ) : (
                <label className="flex h-40 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed">
                  <Upload className="h-6 w-6 text-muted-foreground" />
                  <span className="mt-1 text-xs text-muted-foreground">Subir foto</span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
                </label>
              )}
            </div>
            <div className="mt-4">
              <Label className="text-xs">Preview no cardápio</Label>
              <div className="mt-1 flex gap-3 rounded-md border bg-card p-3">
                {form.foto_url && <img src={form.foto_url} className="h-20 w-20 rounded object-cover" />}
                <div className="flex-1">
                  <div className="font-semibold">{form.nome || "Nome do prato"}</div>
                  <div className="line-clamp-2 text-xs text-muted-foreground">{form.descricao || "Descrição"}</div>
                  <div className="mt-1 font-bold text-primary">{fmtBRL(form.preco)}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div><Label>Nome *</Label><Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></div>
            <div><Label>Categoria *</Label>
              <Select value={form.category_id ?? ""} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                <SelectTrigger><SelectValue placeholder="Escolha..." /></SelectTrigger>
                <SelectContent>{cats.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Descrição</Label><Textarea rows={3} value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></div>
            <div><Label>Preço (R$)</Label><Input type="number" step="0.01" value={form.preco} onChange={(e) => setForm({ ...form, preco: e.target.value as any })} /></div>
            <div><Label>Tag</Label>
              <Select value={form.tag} onValueChange={(v) => setForm({ ...form, tag: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TAGS.map((t) => <SelectItem key={t.v} value={t.v}>{t.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <Label>Disponível</Label>
              <Switch checked={form.disponivel} onCheckedChange={(v) => setForm({ ...form, disponivel: v })} />
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t pt-4">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
