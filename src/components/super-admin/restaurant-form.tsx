import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Eye, EyeOff, Wand2, Upload } from "lucide-react";
import { slugify, randomPassword, DAYS } from "@/lib/format";
import { toast } from "sonner";
import { createRestaurantUsers } from "@/lib/admin.functions";

interface Props {
  restaurantId?: string;
  onClose: () => void;
  onSaved: () => void;
}

export function RestaurantForm({ restaurantId, onClose, onSaved }: Props) {
  const isEdit = !!restaurantId;
  const createUsers = useServerFn(createRestaurantUsers);
  const [saving, setSaving] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const [form, setForm] = useState<{
    nome: string; slug: string;
    cnpj: string | null; telefone: string | null; email_proprietario: string | null;
    endereco: string | null; cidade: string | null; estado: string | null;
    logo_url: string | null;
    cor_primaria: string; cor_secundaria: string;
    horario_abertura: string | null; horario_fechamento: string | null;
    dias_funcionamento: string[];
    informacoes_rodape: string | null;
    plano: "basico" | "completo";
    status: "ativo" | "bloqueado";
  }>({
    nome: "", slug: "",
    cnpj: "", telefone: "", email_proprietario: "",
    endereco: "", cidade: "", estado: "",
    logo_url: null,
    cor_primaria: "#ea580c", cor_secundaria: "#c2410c",
    horario_abertura: "08:00", horario_fechamento: "22:00",
    dias_funcionamento: ["seg", "ter", "qua", "qui", "sex", "sab"],
    informacoes_rodape: "",
    plano: "basico", status: "ativo",
  });
  const [features, setFeatures] = useState({
    chamar_garcom: true,
    pedido_direto: false,
    painel_cozinha: false,
    avaliacao: false,
    taxa_servico: false,
    percentual_taxa: 10,
  });
  const [creds, setCreds] = useState({
    admin_email: "",
    admin_password: randomPassword(),
    cozinha_email: "",
    cozinha_password: randomPassword(),
  });

  const { data: existing } = useQuery({
    queryKey: ["sa-restaurant", restaurantId],
    queryFn: async () => {
      const [r, f] = await Promise.all([
        supabase.from("restaurants").select("*").eq("id", restaurantId!).single(),
        supabase.from("features").select("*").eq("restaurant_id", restaurantId!).maybeSingle(),
      ]);
      return { r: r.data, f: f.data };
    },
    enabled: isEdit,
  });

  useEffect(() => {
    if (existing?.r) {
      const r = existing.r as any;
      setForm((f) => ({ ...f, ...r }));
    }
    if (existing?.f) {
      setFeatures({
        chamar_garcom: existing.f.chamar_garcom,
        pedido_direto: existing.f.pedido_direto,
        painel_cozinha: existing.f.painel_cozinha,
        avaliacao: existing.f.avaliacao,
        taxa_servico: existing.f.taxa_servico,
        percentual_taxa: Number(existing.f.percentual_taxa),
      });
    }
  }, [existing]);

  useEffect(() => {
    if (!isEdit && form.nome && !form.slug) {
      setForm((f) => ({ ...f, slug: slugify(f.nome) }));
    }
    if (!isEdit && form.email_proprietario && !creds.admin_email) {
      setCreds((c) => ({ ...c, admin_email: form.email_proprietario ?? "" }));
    }
  }, [form.nome, form.email_proprietario]);

  const handleLogoUpload = async (file: File) => {
    const id = restaurantId ?? crypto.randomUUID();
    const path = `${id}/logo-${Date.now()}.${file.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("restaurant-assets").upload(path, file, { upsert: true });
    if (error) { toast.error("Erro ao subir logo: " + error.message); return; }
    const { data } = supabase.storage.from("restaurant-assets").getPublicUrl(path);
    setForm((f) => ({ ...f, logo_url: data.publicUrl }));
  };

  const onSubmit = async () => {
    if (!form.nome || !form.slug) { toast.error("Nome e slug obrigatórios"); return; }
    if (!isEdit && (!creds.admin_email || !creds.admin_password)) {
      toast.error("Credenciais do admin obrigatórias"); return;
    }
    setSaving(true);
    try {
      let rid = restaurantId;
      if (isEdit) {
        const { error } = await supabase.from("restaurants").update(form).eq("id", restaurantId!);
        if (error) throw error;
        await supabase.from("features").update(features).eq("restaurant_id", restaurantId!);
      } else {
        const { data, error } = await supabase.from("restaurants").insert(form).select("id").single();
        if (error) throw error;
        rid = data.id;
        await supabase.from("features").insert({ ...features, restaurant_id: rid });
        await createUsers({
          data: {
            restaurant_id: rid!,
            admin_email: creds.admin_email,
            admin_password: creds.admin_password,
            cozinha_email: creds.cozinha_email || null,
            cozinha_password: creds.cozinha_password || null,
          },
        });
      }
      toast.success(isEdit ? "Restaurante atualizado" : "Restaurante criado!");
      onSaved();
    } catch (e: any) {
      toast.error(e?.message ?? "Erro ao salvar");
    } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar restaurante" : "Cadastrar restaurante"}</DialogTitle>
        </DialogHeader>

        <Section title="Dados do restaurante">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Nome *"><Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></Field>
            <Field label="Slug (URL) *"><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: slugify(e.target.value) })} /></Field>
            <Field label="CNPJ"><Input value={form.cnpj ?? ""} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} /></Field>
            <Field label="Telefone"><Input value={form.telefone ?? ""} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></Field>
            <Field label="E-mail do proprietário"><Input type="email" value={form.email_proprietario ?? ""} onChange={(e) => setForm({ ...form, email_proprietario: e.target.value })} /></Field>
            <Field label="Endereço"><Input value={form.endereco ?? ""} onChange={(e) => setForm({ ...form, endereco: e.target.value })} /></Field>
            <Field label="Cidade"><Input value={form.cidade ?? ""} onChange={(e) => setForm({ ...form, cidade: e.target.value })} /></Field>
            <Field label="Estado"><Input value={form.estado ?? ""} onChange={(e) => setForm({ ...form, estado: e.target.value })} /></Field>
          </div>
        </Section>

        <Section title="Aparência">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>Logo</Label>
              <div className="mt-1 flex items-center gap-3">
                {form.logo_url && <img src={form.logo_url} className="h-16 w-16 rounded-md border object-cover" />}
                <label className="flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted">
                  <Upload className="h-4 w-4" /> Subir logo
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleLogoUpload(e.target.files[0])} />
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Cor primária">
                <input type="color" value={form.cor_primaria} onChange={(e) => setForm({ ...form, cor_primaria: e.target.value })} className="h-10 w-full rounded-md border" />
              </Field>
              <Field label="Cor secundária">
                <input type="color" value={form.cor_secundaria} onChange={(e) => setForm({ ...form, cor_secundaria: e.target.value })} className="h-10 w-full rounded-md border" />
              </Field>
            </div>
            <div className="md:col-span-2 rounded-md border p-3">
              <div className="text-xs text-muted-foreground mb-2">Preview do header</div>
              <div className="rounded-md p-4 text-white" style={{ background: `linear-gradient(135deg, ${form.cor_primaria}, ${form.cor_secundaria})` }}>
                <div className="flex items-center gap-3">
                  {form.logo_url && <img src={form.logo_url} className="h-10 w-10 rounded-md object-cover" />}
                  <div>
                    <div className="font-bold">{form.nome || "Nome do restaurante"}</div>
                    <div className="text-xs opacity-90">{form.horario_abertura} – {form.horario_fechamento}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section title="Funcionamento">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Abertura"><Input type="time" value={form.horario_abertura ?? ""} onChange={(e) => setForm({ ...form, horario_abertura: e.target.value })} /></Field>
            <Field label="Fechamento"><Input type="time" value={form.horario_fechamento ?? ""} onChange={(e) => setForm({ ...form, horario_fechamento: e.target.value })} /></Field>
          </div>
          <div className="mt-3">
            <Label>Dias da semana</Label>
            <div className="mt-2 flex flex-wrap gap-3">
              {DAYS.map((d) => (
                <label key={d.key} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={form.dias_funcionamento.includes(d.key)}
                    onCheckedChange={(v) => setForm({ ...form, dias_funcionamento: v ? [...form.dias_funcionamento, d.key] : form.dias_funcionamento.filter((x) => x !== d.key) })}
                  />
                  {d.label}
                </label>
              ))}
            </div>
          </div>
          <Field label="Informações do rodapé" className="mt-3">
            <Textarea value={form.informacoes_rodape ?? ""} onChange={(e) => setForm({ ...form, informacoes_rodape: e.target.value })} rows={2} />
          </Field>
        </Section>

        <Section title="Plano e acesso">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Plano">
              <Select value={form.plano} onValueChange={(v: any) => setForm({ ...form, plano: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="basico">Básico — R$ 79,90</SelectItem>
                  <SelectItem value="completo">Completo — R$ 129,90</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onValueChange={(v: any) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="bloqueado">Bloqueado</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>
        </Section>

        <Section title="Recursos liberados">
          <div className="space-y-3">
            <FeatureToggle label="Chamar garçom" desc="Botão no cardápio do cliente" checked={features.chamar_garcom} onChange={(v) => setFeatures({ ...features, chamar_garcom: v })} />
            <FeatureToggle label="Pedido direto" desc="Cliente pode adicionar ao carrinho (Plano Completo)" checked={features.pedido_direto} onChange={(v) => setFeatures({ ...features, pedido_direto: v })} disabled={form.plano !== "completo"} />
            <FeatureToggle label="Painel da cozinha" desc="Acesso ao /cozinha (Plano Completo)" checked={features.painel_cozinha} onChange={(v) => setFeatures({ ...features, painel_cozinha: v })} disabled={form.plano !== "completo"} />
            <FeatureToggle label="Avaliação de pratos" checked={features.avaliacao} onChange={(v) => setFeatures({ ...features, avaliacao: v })} />
            <div className="flex items-start justify-between rounded-md border p-3">
              <div>
                <div className="text-sm font-medium">Taxa de serviço</div>
                <div className="text-xs text-muted-foreground">Aplicada no total do pedido</div>
                {features.taxa_servico && (
                  <div className="mt-2 flex items-center gap-2">
                    <Input type="number" step="0.5" min={0} max={30} value={features.percentual_taxa} onChange={(e) => setFeatures({ ...features, percentual_taxa: Number(e.target.value) })} className="w-24" />
                    <span className="text-sm">%</span>
                  </div>
                )}
              </div>
              <Switch checked={features.taxa_servico} onCheckedChange={(v) => setFeatures({ ...features, taxa_servico: v })} />
            </div>
          </div>
        </Section>

        {!isEdit && (
          <Section title="Credenciais de acesso">
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="E-mail admin"><Input type="email" value={creds.admin_email} onChange={(e) => setCreds({ ...creds, admin_email: e.target.value })} /></Field>
              <Field label="Senha admin">
                <div className="flex gap-1">
                  <Input type={showPwd ? "text" : "password"} value={creds.admin_password} onChange={(e) => setCreds({ ...creds, admin_password: e.target.value })} />
                  <Button type="button" variant="secondary" size="icon" onClick={() => setShowPwd(!showPwd)}>{showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
                  <Button type="button" variant="secondary" size="icon" onClick={() => setCreds({ ...creds, admin_password: randomPassword() })}><Wand2 className="h-4 w-4" /></Button>
                </div>
              </Field>
              <Field label="E-mail cozinha"><Input type="email" value={creds.cozinha_email} onChange={(e) => setCreds({ ...creds, cozinha_email: e.target.value })} placeholder="opcional" /></Field>
              <Field label="Senha cozinha">
                <div className="flex gap-1">
                  <Input type={showPwd ? "text" : "password"} value={creds.cozinha_password} onChange={(e) => setCreds({ ...creds, cozinha_password: e.target.value })} />
                  <Button type="button" variant="secondary" size="icon" onClick={() => setCreds({ ...creds, cozinha_password: randomPassword() })}><Wand2 className="h-4 w-4" /></Button>
                </div>
              </Field>
            </div>
          </Section>
        )}

        <div className="sticky bottom-0 mt-4 flex justify-end gap-2 border-t bg-card pt-4">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={onSubmit} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-6 first:mt-0">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label className="text-xs">{label}</Label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function FeatureToggle({ label, desc, checked, onChange, disabled }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-md border p-3 ${disabled ? "opacity-60" : ""}`}>
      <div>
        <div className="text-sm font-medium">{label}</div>
        {desc && <div className="text-xs text-muted-foreground">{desc}</div>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}
