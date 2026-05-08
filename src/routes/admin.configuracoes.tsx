import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/admin/layout";
import { getMyRestaurant, updateOwnRestaurant, changeOwnPassword } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";

const DIAS = [
  { id: "seg", l: "Seg" }, { id: "ter", l: "Ter" }, { id: "qua", l: "Qua" },
  { id: "qui", l: "Qui" }, { id: "sex", l: "Sex" }, { id: "sab", l: "Sáb" }, { id: "dom", l: "Dom" },
];

export const Route = createFileRoute("/admin/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — Restaurante" }] }),
  component: () => <AdminLayout><Page /></AdminLayout>,
});

function Page() {
  const qc = useQueryClient();
  const rFn = useServerFn(getMyRestaurant);
  const upd = useServerFn(updateOwnRestaurant);
  const pwd = useServerFn(changeOwnPassword);
  const { data } = useQuery({ queryKey: ["my-rest"], queryFn: () => rFn() });
  const [v, setV] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [newPwd, setNewPwd] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => { if (data?.restaurant) setV({ ...data.restaurant }); }, [data?.restaurant]);

  if (!v) return <div className="p-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;

  async function uploadLogo(file: File) {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `restaurants/${v.id}/logo-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("restaurant-assets").upload(path, file);
      if (error) throw error;
      const { data: u } = supabase.storage.from("restaurant-assets").getPublicUrl(path);
      setV({ ...v, logo_url: u.publicUrl });
    } catch (e: any) { toast.error(e?.message || "Falha"); }
    finally { setUploading(false); }
  }

  async function save(e: any) {
    e.preventDefault();
    setSaving(true);
    try {
      await upd({ data: {
        nome: v.nome, telefone: v.telefone, endereco: v.endereco, cidade: v.cidade, estado: v.estado,
        cor_primaria: v.cor_primaria, cor_secundaria: v.cor_secundaria, logo_url: v.logo_url,
        horario_abertura: v.horario_abertura, horario_fechamento: v.horario_fechamento,
        dias_funcionamento: v.dias_funcionamento,
        mensagem_boas_vindas: v.mensagem_boas_vindas, informacoes_rodape: v.informacoes_rodape,
      }});
      toast.success("Salvo");
      qc.invalidateQueries({ queryKey: ["my-rest"] });
    } catch (e: any) { toast.error(e?.message || "Erro"); }
    finally { setSaving(false); }
  }

  async function changePwd() {
    if (newPwd.length < 8) return toast.error("Mín. 8 caracteres");
    try { await pwd({ data: { password: newPwd } }); toast.success("Senha alterada"); setNewPwd(""); }
    catch (e: any) { toast.error(e?.message || "Erro"); }
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Configurações</h1>
      <form onSubmit={save} className="space-y-6">
        <Section title="Identidade">
          <div className="flex items-start gap-6">
            <label className="aspect-square w-32 rounded-full border-2 border-dashed cursor-pointer overflow-hidden bg-muted/30 hover:border-primary transition flex items-center justify-center">
              {v.logo_url ? <img src={v.logo_url} alt="" className="w-full h-full object-cover" /> : (uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5 text-muted-foreground" />)}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
            </label>
            <div className="flex-1 space-y-3">
              <Field label="Nome" value={v.nome} onChange={(x) => setV({ ...v, nome: x })} />
              <Field label="Telefone" value={v.telefone || ""} onChange={(x) => setV({ ...v, telefone: x })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Color label="Cor primária" value={v.cor_primaria} onChange={(x) => setV({ ...v, cor_primaria: x })} />
            <Color label="Cor secundária" value={v.cor_secundaria} onChange={(x) => setV({ ...v, cor_secundaria: x })} />
          </div>
        </Section>

        <Section title="Endereço">
          <Field label="Endereço" value={v.endereco || ""} onChange={(x) => setV({ ...v, endereco: x })} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cidade" value={v.cidade || ""} onChange={(x) => setV({ ...v, cidade: x })} />
            <Field label="Estado" value={v.estado || ""} onChange={(x) => setV({ ...v, estado: x.toUpperCase().slice(0, 2) })} />
          </div>
        </Section>

        <Section title="Funcionamento">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Abertura" type="time" value={v.horario_abertura} onChange={(x) => setV({ ...v, horario_abertura: x })} />
            <Field label="Fechamento" type="time" value={v.horario_fechamento} onChange={(x) => setV({ ...v, horario_fechamento: x })} />
          </div>
          <div className="flex flex-wrap gap-2">
            {DIAS.map((d) => (
              <button type="button" key={d.id}
                onClick={() => setV({ ...v, dias_funcionamento: v.dias_funcionamento.includes(d.id) ? v.dias_funcionamento.filter((x: string) => x !== d.id) : [...v.dias_funcionamento, d.id] })}
                className={`px-3 py-1.5 rounded-lg border text-sm ${v.dias_funcionamento.includes(d.id) ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
                {d.l}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Cardápio">
          <div>
            <span className="text-xs font-medium text-muted-foreground">Mensagem de boas-vindas</span>
            <textarea value={v.mensagem_boas_vindas || ""} onChange={(e) => setV({ ...v, mensagem_boas_vindas: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-lg border bg-card text-sm" rows={2} />
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground">Informações de rodapé</span>
            <textarea value={v.informacoes_rodape || ""} onChange={(e) => setV({ ...v, informacoes_rodape: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-lg border bg-card text-sm" rows={2} />
          </div>
        </Section>

        <button disabled={saving} className="w-full bg-primary text-primary-foreground py-3 rounded-lg font-semibold disabled:opacity-50 inline-flex justify-center items-center gap-2">
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Salvar alterações
        </button>
      </form>

      <div className="rounded-xl border bg-card p-5 mt-6">
        <h3 className="font-semibold mb-3">Alterar senha</h3>
        <div className="flex gap-2">
          <input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="Nova senha (mín. 8)"
            className="flex-1 px-3 py-2 rounded-lg border bg-card text-sm" />
          <button onClick={changePwd} className="bg-primary text-primary-foreground px-4 rounded-lg font-semibold text-sm hover:bg-primary-hover">Alterar</button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: any) {
  return <div className="rounded-xl border bg-card p-5 space-y-4"><h3 className="font-semibold">{title}</h3>{children}</div>;
}
function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2 rounded-lg border bg-card text-sm" />
    </div>
  );
}
function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="mt-1 flex gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 rounded-lg border" />
        <input value={value} onChange={(e) => onChange(e.target.value)} className="flex-1 px-3 py-2 rounded-lg border bg-card text-sm" />
      </div>
    </div>
  );
}
