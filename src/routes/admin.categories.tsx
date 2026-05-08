import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/categories")({ component: () => <AdminLayout><Categories /></AdminLayout> });

const ICONS = ["salad", "bowl", "meat", "fish", "cake", "beer", "coffee", "bottle", "pizza", "egg", "soup", "cheese", "carrot", "ice-cream", "burger"];

function Categories() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id!;
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const [icone, setIcone] = useState("salad");

  const { data: cats = [], isLoading } = useQuery({
    queryKey: ["cats", restaurantId],
    queryFn: async () => (await supabase.from("categories").select("*").eq("restaurant_id", restaurantId).order("ordem")).data ?? [],
  });

  const add = async () => {
    if (!nome) return;
    const ordem = cats.length;
    const { error } = await supabase.from("categories").insert({ restaurant_id: restaurantId, nome, icone, ordem });
    if (error) return toast.error(error.message);
    setNome(""); setIcone("salad");
    qc.invalidateQueries({ queryKey: ["cats", restaurantId] });
  };
  const move = async (id: string, dir: -1 | 1) => {
    const idx = cats.findIndex((c: any) => c.id === id);
    const swap = idx + dir;
    if (swap < 0 || swap >= cats.length) return;
    const a = cats[idx] as any, b = cats[swap] as any;
    await Promise.all([
      supabase.from("categories").update({ ordem: b.ordem }).eq("id", a.id),
      supabase.from("categories").update({ ordem: a.ordem }).eq("id", b.id),
    ]);
    qc.invalidateQueries({ queryKey: ["cats", restaurantId] });
  };
  const update = async (id: string, patch: any) => {
    await supabase.from("categories").update(patch).eq("id", id);
    qc.invalidateQueries({ queryKey: ["cats", restaurantId] });
  };
  const remove = async (id: string) => {
    const { count } = await supabase.from("products").select("*", { count: "exact", head: true }).eq("category_id", id);
    if (count && !confirm(`Esta categoria tem ${count} pratos. Excluir mesmo assim?`)) return;
    await supabase.from("categories").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["cats", restaurantId] });
  };

  return (
    <div className="max-w-2xl">
      <div className="mb-4 flex gap-2 rounded-lg border bg-card p-4">
        <Input placeholder="Nova categoria" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Select value={icone} onValueChange={setIcone}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>{ICONS.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
        </Select>
        <Button onClick={add}><Plus className="h-4 w-4" /></Button>
      </div>
      <div className="rounded-lg border bg-card">
        {isLoading ? <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin" /> :
          cats.length === 0 ? <div className="p-6 text-center text-muted-foreground">Nenhuma categoria.</div> :
          <ul>
            {cats.map((c: any, i: number) => (
              <li key={c.id} className="flex items-center gap-2 border-b p-3 last:border-0">
                <div className="flex flex-col">
                  <button onClick={() => move(c.id, -1)} disabled={i === 0} className="text-xs text-muted-foreground disabled:opacity-30">▲</button>
                  <button onClick={() => move(c.id, 1)} disabled={i === cats.length - 1} className="text-xs text-muted-foreground disabled:opacity-30">▼</button>
                </div>
                <Input value={c.nome} onChange={(e) => update(c.id, { nome: e.target.value })} className="flex-1" />
                <Select value={c.icone} onValueChange={(v) => update(c.id, { icone: v })}>
                  <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                  <SelectContent>{ICONS.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
                </Select>
                <Button variant="ghost" size="sm" onClick={() => remove(c.id)}><Trash2 className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        }
      </div>
    </div>
  );
}
