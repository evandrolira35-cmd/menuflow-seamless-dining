import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Loader2, GripVertical } from "lucide-react";
import { toast } from "sonner";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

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

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const add = async () => {
    if (!nome) return;
    const ordem = cats.length;
    const { error } = await supabase.from("categories").insert({ restaurant_id: restaurantId, nome, icone, ordem });
    if (error) return toast.error(error.message);
    setNome(""); setIcone("salad");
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

  const onDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIdx = cats.findIndex((c: any) => c.id === active.id);
    const newIdx = cats.findIndex((c: any) => c.id === over.id);
    const reordered = arrayMove(cats as any[], oldIdx, newIdx);
    qc.setQueryData(["cats", restaurantId], reordered);
    await Promise.all(reordered.map((c: any, i) => supabase.from("categories").update({ ordem: i }).eq("id", c.id)));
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
          cats.length === 0 ? <div className="p-6 text-center text-muted-foreground">Nenhuma categoria.</div> : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={(cats as any[]).map((c) => c.id)} strategy={verticalListSortingStrategy}>
              <ul>
                {(cats as any[]).map((c) => (
                  <SortableRow key={c.id} c={c} icons={ICONS} onUpdate={update} onRemove={remove} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
      </div>
    </div>
  );
}

function SortableRow({ c, icons, onUpdate, onRemove }: any) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: c.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 };
  return (
    <li ref={setNodeRef} style={style} className="flex items-center gap-2 border-b p-3 last:border-0 bg-card">
      <button {...attributes} {...listeners} className="cursor-grab text-muted-foreground"><GripVertical className="h-4 w-4" /></button>
      <Input value={c.nome} onChange={(e) => onUpdate(c.id, { nome: e.target.value })} className="flex-1" />
      <Select value={c.icone} onValueChange={(v) => onUpdate(c.id, { icone: v })}>
        <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
        <SelectContent>{icons.map((i: string) => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
      </Select>
      <Button variant="ghost" size="sm" onClick={() => onRemove(c.id)}><Trash2 className="h-4 w-4" /></Button>
    </li>
  );
}
