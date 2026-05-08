import { createFileRoute, useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Trash2 } from "lucide-react";
import { SuperAdminLayout } from "@/components/super-admin/layout";
import { RestaurantForm, emptyForm, type RestaurantFormValue } from "@/components/super-admin/restaurant-form";
import { getRestaurantDetail, updateRestaurant, deleteRestaurant } from "@/lib/super-admin.functions";

export const Route = createFileRoute("/super-admin/restaurantes/$id")({
  head: () => ({ meta: [{ title: "Restaurante — Super admin" }] }),
  component: () => <SuperAdminLayout><Page /></SuperAdminLayout>,
});

function Page() {
  const { id } = useParams({ from: "/super-admin/restaurantes/$id" });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const detailFn = useServerFn(getRestaurantDetail);
  const updateFn = useServerFn(updateRestaurant);
  const deleteFn = useServerFn(deleteRestaurant);
  const { data, isLoading } = useQuery({
    queryKey: ["sa-detail", id], queryFn: () => detailFn({ data: { id } }),
  });
  const [form, setForm] = useState<RestaurantFormValue>(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data?.restaurant) return;
    const r = data.restaurant; const f = data.features;
    setForm({
      ...emptyForm, nome: r.nome, slug: r.slug,
      cnpj: r.cnpj || "", telefone: r.telefone || "", email_proprietario: r.email_proprietario || "",
      endereco: r.endereco || "", cidade: r.cidade || "", estado: r.estado || "",
      cor_primaria: r.cor_primaria, cor_secundaria: r.cor_secundaria, logo_url: r.logo_url,
      horario_abertura: r.horario_abertura || "08:00", horario_fechamento: r.horario_fechamento || "22:00",
      dias_funcionamento: r.dias_funcionamento,
      mensagem_boas_vindas: r.mensagem_boas_vindas || "", informacoes_rodape: r.informacoes_rodape || "",
      plano: r.plano, status: r.status,
      features: f ? {
        chamar_garcom: f.chamar_garcom, pedir_conta: (f as any).pedir_conta ?? true,
        pedido_direto: f.pedido_direto, painel_cozinha: f.painel_cozinha,
        avaliacao: f.avaliacao, taxa_servico: f.taxa_servico, percentual_taxa: Number(f.percentual_taxa),
      } : emptyForm.features,
      admin_email: "", admin_password: "", cozinha_email: "", cozinha_password: "",
    });
  }, [data]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await updateFn({
        data: {
          id,
          patch: {
            nome: form.nome, slug: form.slug, cnpj: form.cnpj || null, telefone: form.telefone || null,
            email_proprietario: form.email_proprietario || null, endereco: form.endereco || null,
            cidade: form.cidade || null, estado: form.estado || null,
            cor_primaria: form.cor_primaria, cor_secundaria: form.cor_secundaria, logo_url: form.logo_url,
            horario_abertura: form.horario_abertura, horario_fechamento: form.horario_fechamento,
            dias_funcionamento: form.dias_funcionamento,
            mensagem_boas_vindas: form.mensagem_boas_vindas || null, informacoes_rodape: form.informacoes_rodape || null,
            plano: form.plano, status: form.status,
          },
          features: { ...form.features },
        },
      });
      toast.success("Atualizado!");
      qc.invalidateQueries({ queryKey: ["sa-detail", id] });
      qc.invalidateQueries({ queryKey: ["sa-overview"] });
    } catch (e: any) { toast.error(e?.message || "Erro"); }
    finally { setSaving(false); }
  }

  async function onDelete() {
    if (!confirm("Excluir restaurante e todos os dados? Essa ação não pode ser desfeita.")) return;
    try {
      await deleteFn({ data: { id } });
      toast.success("Restaurante excluído");
      navigate({ to: "/super-admin/restaurantes" });
    } catch (e: any) { toast.error(e?.message || "Erro"); }
  }

  if (isLoading) return <div className="p-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;

  return (
    <form onSubmit={onSubmit} className="p-8 max-w-4xl mx-auto pb-32">
      <button type="button" onClick={() => navigate({ to: "/super-admin/restaurantes" })}
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-2 mb-3">
        <ArrowLeft className="h-4 w-4" /> Restaurantes
      </button>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{form.nome}</h1>
        <button type="button" onClick={onDelete} className="text-sm text-destructive hover:bg-destructive-light px-3 py-2 rounded-lg inline-flex items-center gap-2">
          <Trash2 className="h-4 w-4" /> Excluir
        </button>
      </div>
      <RestaurantForm value={form} onChange={setForm} mode="edit" />
      <div className="fixed bottom-0 left-60 right-0 bg-card border-t px-8 py-4 flex justify-end gap-3 z-10">
        <button disabled={saving} className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary hover:bg-primary-hover text-primary-foreground rounded-lg text-sm font-semibold disabled:opacity-50">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar alterações
        </button>
      </div>
    </form>
  );
}
