import { createFileRoute } from "@tanstack/react-router";
import { AdminLayout } from "@/components/admin/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload } from "lucide-react";
import { DAYS } from "@/lib/format";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/settings")({ component: () => <AdminLayout><Settings /></AdminLayout> });

function Settings() {
  const { roles } = useAuth();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id!;
  const [r, setR] = useState<any>(null);
  const [pwd, setPwd] = useState("");

  useEffect(() => {
    supabase.from("restaurants").select("*").eq("id", restaurantId).single().then(({ data }) => setR(data));
  }, [restaurantId]);

  if (!r) return null;

  const save = async () => {
    const { error } = await supabase.from("restaurants").update(r).eq("id", restaurantId);
    if (error) return toast.error(error.message);
    toast.success("Salvo!");
  };
  const upload = async (file: File) => {
    const path = `${restaurantId}/logo-${Date.now()}.${file.name.split(".").pop()}`;
    await supabase.storage.from("restaurant-assets").upload(path, file);
    const { data } = supabase.storage.from("restaurant-assets").getPublicUrl(path);
    setR({ ...r, logo_url: data.publicUrl });
  };
  const changePwd = async () => {
    if (!pwd) return;
    const { error } = await supabase.auth.updateUser({ password: pwd });
    if (error) return toast.error(error.message);
    setPwd(""); toast.success("Senha alterada");
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Section title="Dados">
        <div className="grid gap-3 md:grid-cols-2">
          <F l="Nome"><Input value={r.nome} onChange={(e) => setR({ ...r, nome: e.target.value })} /></F>
          <F l="Telefone"><Input value={r.telefone ?? ""} onChange={(e) => setR({ ...r, telefone: e.target.value })} /></F>
          <F l="Endereço" wide><Input value={r.endereco ?? ""} onChange={(e) => setR({ ...r, endereco: e.target.value })} /></F>
          <F l="Abertura"><Input type="time" value={r.horario_abertura ?? ""} onChange={(e) => setR({ ...r, horario_abertura: e.target.value })} /></F>
          <F l="Fechamento"><Input type="time" value={r.horario_fechamento ?? ""} onChange={(e) => setR({ ...r, horario_fechamento: e.target.value })} /></F>
        </div>
        <div className="mt-3">
          <Label>Dias de funcionamento</Label>
          <div className="mt-2 flex flex-wrap gap-3">
            {DAYS.map((d) => (
              <label key={d.key} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={r.dias_funcionamento?.includes(d.key)}
                  onCheckedChange={(v) => setR({ ...r, dias_funcionamento: v ? [...(r.dias_funcionamento ?? []), d.key] : (r.dias_funcionamento ?? []).filter((x: string) => x !== d.key) })}
                />{d.label}
              </label>
            ))}
          </div>
        </div>
        <F l="Informações do rodapé" wide><Textarea rows={2} value={r.informacoes_rodape ?? ""} onChange={(e) => setR({ ...r, informacoes_rodape: e.target.value })} /></F>
        <F l="Mensagem de boas-vindas (cardápio)" wide><Textarea rows={2} value={r.mensagem_boas_vindas ?? ""} onChange={(e) => setR({ ...r, mensagem_boas_vindas: e.target.value })} /></F>
      </Section>

      <Section title="Aparência">
        <div className="flex items-center gap-3">
          {r.logo_url && <img src={r.logo_url} className="h-16 w-16 rounded-md border object-cover" />}
          <label className="flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted">
            <Upload className="h-4 w-4" /> Trocar logo
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <F l="Cor primária"><input type="color" value={r.cor_primaria} onChange={(e) => setR({ ...r, cor_primaria: e.target.value })} className="h-10 w-full rounded-md border" /></F>
          <F l="Cor secundária"><input type="color" value={r.cor_secundaria} onChange={(e) => setR({ ...r, cor_secundaria: e.target.value })} className="h-10 w-full rounded-md border" /></F>
        </div>
        <div className="mt-3 rounded-md p-4 text-white" style={{ background: `linear-gradient(135deg, ${r.cor_primaria}, ${r.cor_secundaria})` }}>
          <div className="font-bold">{r.nome}</div>
          <div className="text-xs opacity-90">{r.horario_abertura} – {r.horario_fechamento}</div>
        </div>
      </Section>

      <Button onClick={save}>Salvar configurações</Button>

      <Section title="Senha">
        <div className="flex gap-2">
          <Input type="password" placeholder="Nova senha" value={pwd} onChange={(e) => setPwd(e.target.value)} />
          <Button onClick={changePwd}>Alterar senha</Button>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: any }) {
  return <div className="rounded-lg border bg-card p-5"><h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3><div className="mt-3">{children}</div></div>;
}
function F({ l, children, wide }: { l: string; children: any; wide?: boolean }) {
  return <div className={wide ? "md:col-span-2" : ""}><Label className="text-xs">{l}</Label><div className="mt-1">{children}</div></div>;
}
