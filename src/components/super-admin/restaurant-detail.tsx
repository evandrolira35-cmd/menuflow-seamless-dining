import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fmtBRL, randomPassword } from "@/lib/format";
import { toast } from "sonner";
import { resetUserPassword, deleteRestaurant } from "@/lib/admin.functions";
import { Loader2, Trash2, KeyRound } from "lucide-react";

export function RestaurantDetail({ restaurantId, onClose, onEdit }: { restaurantId: string; onClose: () => void; onEdit: () => void }) {
  const resetPwd = useServerFn(resetUserPassword);
  const delRest = useServerFn(deleteRestaurant);
  const [confirmDel, setConfirmDel] = useState(0);
  const [working, setWorking] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["sa-detail", restaurantId],
    queryFn: async () => {
      const [r, products, tables, orders, totals] = await Promise.all([
        supabase.from("restaurants").select("*, features(*)").eq("id", restaurantId).single(),
        supabase.from("products").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId),
        supabase.from("tables").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId),
        supabase.from("orders").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId),
        supabase.from("orders").select("total").eq("restaurant_id", restaurantId).neq("status", "cancelado"),
      ]);
      const fat = (totals.data ?? []).reduce((acc, o) => acc + Number(o.total), 0);
      return {
        rest: r.data,
        products: products.count ?? 0,
        tables: tables.count ?? 0,
        orders: orders.count ?? 0,
        faturamento: fat,
      };
    },
  });

  const onResetPwd = async (role: "restaurant_admin" | "cozinha") => {
    const newPwd = randomPassword();
    setWorking(true);
    try {
      await resetPwd({ data: { restaurant_id: restaurantId, role, new_password: newPwd } });
      navigator.clipboard.writeText(newPwd).catch(() => null);
      toast.success(`Senha redefinida: ${newPwd} (copiada)`);
    } catch (e: any) { toast.error(e?.message); } finally { setWorking(false); }
  };

  const onDelete = async () => {
    if (confirmDel < 2) { setConfirmDel(confirmDel + 1); return; }
    setWorking(true);
    try {
      await delRest({ data: { restaurant_id: restaurantId } });
      toast.success("Restaurante excluído");
      onClose();
    } catch (e: any) { toast.error(e?.message); } finally { setWorking(false); }
  };

  if (isLoading || !data) return (
    <Dialog open onOpenChange={onClose}><DialogContent><Loader2 className="mx-auto h-6 w-6 animate-spin" /></DialogContent></Dialog>
  );

  const r = data.rest as any;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{r.nome}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Pedidos" value={data.orders.toString()} />
          <Stat label="Faturamento" value={fmtBRL(data.faturamento)} />
          <Stat label="Pratos" value={data.products.toString()} />
          <Stat label="Mesas" value={data.tables.toString()} />
        </div>

        <div className="mt-6 space-y-2 text-sm">
          <Row k="Slug" v={`/${r.slug}`} />
          <Row k="Plano" v={r.plano} />
          <Row k="Status" v={r.status} />
          <Row k="E-mail" v={r.email_proprietario ?? "—"} />
          <Row k="Telefone" v={r.telefone ?? "—"} />
          <Row k="Endereço" v={`${r.endereco ?? "—"} ${r.cidade ?? ""} ${r.estado ?? ""}`} />
        </div>

        <div className="mt-6 flex flex-wrap gap-2 border-t pt-4">
          <Button onClick={onEdit}>Editar</Button>
          <Button variant="secondary" onClick={() => onResetPwd("restaurant_admin")} disabled={working}>
            <KeyRound className="mr-1 h-4 w-4" /> Reset senha admin
          </Button>
          <Button variant="secondary" onClick={() => onResetPwd("cozinha")} disabled={working}>
            <KeyRound className="mr-1 h-4 w-4" /> Reset senha cozinha
          </Button>
          <Button variant="destructive" onClick={onDelete} disabled={working}>
            <Trash2 className="mr-1 h-4 w-4" />
            {confirmDel === 0 ? "Excluir" : confirmDel === 1 ? "Confirme: clique novamente" : "Confirmar exclusão!"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-card p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between border-b py-1.5"><span className="text-muted-foreground">{k}</span><span className="font-medium">{v}</span></div>;
}
