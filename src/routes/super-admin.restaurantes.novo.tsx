import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2 } from "lucide-react";
import { SuperAdminLayout } from "@/components/super-admin/layout";
import { RestaurantForm, emptyForm } from "@/components/super-admin/restaurant-form";
import { createRestaurant } from "@/lib/super-admin.functions";

export const Route = createFileRoute("/super-admin/restaurantes/novo")({
  head: () => ({ meta: [{ title: "Novo restaurante — Super admin" }] }),
  component: () => <SuperAdminLayout><Page /></SuperAdminLayout>,
});

function Page() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fn = useServerFn(createRestaurant);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.admin_email || !form.admin_password || form.admin_password.length < 8) {
      toast.error("Defina e-mail e senha do admin (mín. 8 caracteres)");
      return;
    }
    setSaving(true);
    try {
      await fn({ data: form as any });
      toast.success("Restaurante criado!");
      qc.invalidateQueries({ queryKey: ["sa-overview"] });
      navigate({ to: "/super-admin/restaurantes" });
    } catch (e: any) {
      toast.error(e?.message || "Erro ao criar");
    } finally { setSaving(false); }
  }

  return (
    <form onSubmit={onSubmit} className="p-8 max-w-4xl mx-auto pb-32">
      <button type="button" onClick={() => navigate({ to: "/super-admin/restaurantes" })}
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-2 mb-3">
        <ArrowLeft className="h-4 w-4" /> Restaurantes
      </button>
      <h1 className="text-2xl font-bold mb-6">Novo restaurante</h1>
      <RestaurantForm value={form} onChange={setForm} mode="create" />
      <div className="fixed bottom-0 left-60 right-0 bg-card border-t px-8 py-4 flex justify-end gap-3 z-10">
        <button type="button" onClick={() => navigate({ to: "/super-admin/restaurantes" })}
          className="px-5 py-2.5 rounded-lg border hover:bg-muted text-sm font-medium">Cancelar</button>
        <button disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-hover text-primary-foreground rounded-lg text-sm font-semibold disabled:opacity-50">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Criar restaurante
        </button>
      </div>
    </form>
  );
}
