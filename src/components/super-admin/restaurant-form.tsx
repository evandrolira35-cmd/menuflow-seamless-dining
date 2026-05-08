import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { slugify, maskCnpj, maskPhone, randomPassword } from "@/lib/format";
import { Eye, EyeOff, Copy, Check, Upload, RefreshCw, Loader2 } from "lucide-react";
import { toast } from "sonner";

const DIAS = [
  { id: "seg", l: "Seg" }, { id: "ter", l: "Ter" }, { id: "qua", l: "Qua" },
  { id: "qui", l: "Qui" }, { id: "sex", l: "Sex" }, { id: "sab", l: "Sáb" }, { id: "dom", l: "Dom" },
];

export type RestaurantFormValue = {
  nome: string; slug: string; cnpj: string; telefone: string; email_proprietario: string;
  endereco: string; cidade: string; estado: string;
  cor_primaria: string; cor_secundaria: string; logo_url: string | null;
  horario_abertura: string; horario_fechamento: string; dias_funcionamento: string[];
  mensagem_boas_vindas: string; informacoes_rodape: string;
  plano: "basico" | "completo"; status: "ativo" | "bloqueado";
  features: {
    chamar_garcom: boolean; pedir_conta: boolean;
    pedido_direto: boolean; painel_cozinha: boolean;
    avaliacao: boolean; taxa_servico: boolean; percentual_taxa: number;
  };
  admin_email: string; admin_password: string;
  cozinha_email: string; cozinha_password: string;
};

export const emptyForm: RestaurantFormValue = {
  nome: "", slug: "", cnpj: "", telefone: "", email_proprietario: "",
  endereco: "", cidade: "", estado: "",
  cor_primaria: "#ea580c", cor_secundaria: "#c2410c", logo_url: null,
  horario_abertura: "08:00", horario_fechamento: "22:00",
  dias_funcionamento: ["seg", "ter", "qua", "qui", "sex", "sab", "dom"],
  mensagem_boas_vindas: "", informacoes_rodape: "",
  plano: "basico", status: "ativo",
  features: {
    chamar_garcom: true, pedir_conta: true, pedido_direto: false,
    painel_cozinha: false, avaliacao: false, taxa_servico: false, percentual_taxa: 10,
  },
  admin_email: "", admin_password: "", cozinha_email: "", cozinha_password: "",
};

export function RestaurantForm({
  value, onChange, mode,
}: { value: RestaurantFormValue; onChange: (v: RestaurantFormValue) => void; mode: "create" | "edit" }) {
  const v = value;
  const set = (patch: Partial<RestaurantFormValue>) => onChange({ ...v, ...patch });
  const setF = (patch: Partial<RestaurantFormValue["features"]>) =>
    onChange({ ...v, features: { ...v.features, ...patch } });

  const [showAdminPwd, setShowAdminPwd] = useState(false);
  const [showKitchenPwd, setShowKitchenPwd] = useState(false);
  const [uploading, setUploading] = useState(false);

  // auto-slug while creating
  useEffect(() => {
    if (mode === "create" && v.nome && !v.slug) set({ slug: slugify(v.nome) });
  }, [v.nome]);

  const isBasico = v.plano === "basico";

  async function uploadLogo(file: File) {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const path = `restaurants/temp/logos/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("restaurant-assets").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("restaurant-assets").getPublicUrl(path);
      set({ logo_url: data.publicUrl });
    } catch (e: any) {
      toast.error(e?.message || "Falha no upload");
    } finally { setUploading(false); }
  }

  return (
    <div className="space-y-6">
      <Section title="Dados">
        <Grid>
          <Input label="Nome" value={v.nome} onChange={(x) => set({ nome: x })} required />
          <div>
            <Label>Slug (URL)</Label>
            <input value={v.slug} onChange={(e) => set({ slug: slugify(e.target.value) })}
              className="mt-1 w-full px-3 py-2.5 rounded-lg border bg-card text-sm" />
            <div className="text-xs text-muted-foreground mt-1.5">URL: /{v.slug}/mesa/1</div>
          </div>
          <Input label="CNPJ" value={v.cnpj} onChange={(x) => set({ cnpj: maskCnpj(x) })} />
          <Input label="Telefone" value={v.telefone} onChange={(x) => set({ telefone: maskPhone(x) })} />
          <Input label="E-mail do proprietário" type="email" value={v.email_proprietario} onChange={(x) => set({ email_proprietario: x })} />
          <Input label="Endereço" value={v.endereco} onChange={(x) => set({ endereco: x })} />
          <Input label="Cidade" value={v.cidade} onChange={(x) => set({ cidade: x })} />
          <Input label="Estado" value={v.estado} onChange={(x) => set({ estado: x.toUpperCase().slice(0, 2) })} />
        </Grid>
      </Section>

      <Section title="Aparência">
        <div className="grid lg:grid-cols-[200px_1fr] gap-6">
          <div>
            <Label>Logo</Label>
            <label className="mt-1 aspect-square rounded-full border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden bg-muted/30 hover:border-primary transition relative">
              {v.logo_url ? <img src={v.logo_url} alt="" className="w-full h-full object-cover" />
                : uploading ? <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                : <div className="text-center text-muted-foreground"><Upload className="h-5 w-5 mx-auto" /><div className="text-xs mt-1">Enviar</div></div>}
              <input type="file" accept="image/*" className="hidden"
                onChange={(e) => e.target.files?.[0] && uploadLogo(e.target.files[0])} />
            </label>
          </div>
          <div className="space-y-4">
            <Grid>
              <ColorField label="Cor primária" value={v.cor_primaria} onChange={(x) => set({ cor_primaria: x })} />
              <ColorField label="Cor secundária" value={v.cor_secundaria} onChange={(x) => set({ cor_secundaria: x })} />
            </Grid>
            <div className="rounded-xl border overflow-hidden">
              <div className="px-4 py-3 text-xs font-medium text-muted-foreground border-b bg-muted/30">Pré-visualização do cardápio</div>
              <div className="p-5 flex items-center gap-3" style={{ background: v.cor_primaria, color: "white" }}>
                {v.logo_url
                  ? <img src={v.logo_url} alt="" className="h-12 w-12 rounded-full object-cover bg-white" />
                  : <div className="h-12 w-12 rounded-full bg-white/20" />}
                <div>
                  <div className="font-bold">{v.nome || "Nome do restaurante"}</div>
                  <div className="text-xs opacity-90">{v.mensagem_boas_vindas || "Mensagem de boas-vindas"}</div>
                </div>
              </div>
              <div className="p-4 bg-card flex gap-2">
                <button type="button" className="px-3 py-1.5 rounded-full text-xs font-semibold text-white" style={{ background: v.cor_primaria }}>Categoria 1</button>
                <button type="button" className="px-3 py-1.5 rounded-full text-xs border">Categoria 2</button>
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Funcionamento">
        <Grid>
          <div>
            <Label>Abertura</Label>
            <input type="time" value={v.horario_abertura} onChange={(e) => set({ horario_abertura: e.target.value })}
              className="mt-1 w-full px-3 py-2.5 rounded-lg border bg-card text-sm" />
          </div>
          <div>
            <Label>Fechamento</Label>
            <input type="time" value={v.horario_fechamento} onChange={(e) => set({ horario_fechamento: e.target.value })}
              className="mt-1 w-full px-3 py-2.5 rounded-lg border bg-card text-sm" />
          </div>
        </Grid>
        <div>
          <Label>Dias de funcionamento</Label>
          <div className="mt-2 flex flex-wrap gap-2">
            {DIAS.map((d) => {
              const active = v.dias_funcionamento.includes(d.id);
              return (
                <button key={d.id} type="button"
                  onClick={() => set({
                    dias_funcionamento: active
                      ? v.dias_funcionamento.filter((x) => x !== d.id)
                      : [...v.dias_funcionamento, d.id]
                  })}
                  className={`px-3 py-1.5 rounded-lg border text-sm font-medium transition ${
                    active ? "bg-primary text-primary-foreground border-primary" : "bg-card hover:bg-muted"
                  }`}>{d.l}</button>
              );
            })}
          </div>
        </div>
        <Input label="Mensagem de boas-vindas" value={v.mensagem_boas_vindas} onChange={(x) => set({ mensagem_boas_vindas: x })} />
        <Input label="Rodapé" value={v.informacoes_rodape} onChange={(x) => set({ informacoes_rodape: x })} />
      </Section>

      <Section title="Plano">
        <div className="grid sm:grid-cols-2 gap-3">
          {(["basico", "completo"] as const).map((p) => (
            <button key={p} type="button" onClick={() => set({ plano: p })}
              className={`text-left p-5 rounded-xl border-2 transition ${
                v.plano === p ? "border-primary bg-primary-light/40" : "hover:bg-muted/40"
              }`}>
              <div className="font-bold capitalize">{p}</div>
              <div className="text-2xl font-bold mt-2">{p === "basico" ? "R$ 79,90" : "R$ 129,90"}<span className="text-xs text-muted-foreground font-normal">/mês</span></div>
              <div className="text-xs text-muted-foreground mt-2">
                {p === "basico" ? "Cardápio + QR Code" : "Cardápio + Pedidos + Cozinha"}
              </div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Recursos">
        <div className="grid sm:grid-cols-2 gap-2">
          <Toggle label="Chamar garçom" checked={v.features.chamar_garcom} onChange={(x) => setF({ chamar_garcom: x })} />
          <Toggle label="Pedir conta" checked={v.features.pedir_conta} onChange={(x) => setF({ pedir_conta: x })} />
          <Toggle label="Pedido direto" disabled={isBasico} hint={isBasico ? "Bloqueado no plano básico" : undefined}
            checked={!isBasico && v.features.pedido_direto} onChange={(x) => setF({ pedido_direto: x })} />
          <Toggle label="Painel da cozinha" disabled={isBasico} hint={isBasico ? "Bloqueado no plano básico" : undefined}
            checked={!isBasico && v.features.painel_cozinha} onChange={(x) => setF({ painel_cozinha: x })} />
          <Toggle label="Avaliação" checked={v.features.avaliacao} onChange={(x) => setF({ avaliacao: x })} />
          <Toggle label="Taxa de serviço" checked={v.features.taxa_servico} onChange={(x) => setF({ taxa_servico: x })} />
        </div>
        {v.features.taxa_servico && (
          <div>
            <Label>Percentual da taxa (%)</Label>
            <input type="number" min={0} max={30} step={0.5} value={v.features.percentual_taxa}
              onChange={(e) => setF({ percentual_taxa: Number(e.target.value) })}
              className="mt-1 w-32 px-3 py-2.5 rounded-lg border bg-card text-sm" />
          </div>
        )}
      </Section>

      <Section title="Status">
        <div className="grid sm:grid-cols-2 gap-3">
          {(["ativo", "bloqueado"] as const).map((s) => (
            <button key={s} type="button" onClick={() => set({ status: s })}
              className={`p-4 rounded-xl border-2 text-left transition ${
                v.status === s
                  ? s === "ativo" ? "border-success bg-success-light/50" : "border-destructive bg-destructive-light/50"
                  : "hover:bg-muted/40"
              }`}>
              <div className="font-semibold capitalize">{s}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {s === "ativo" ? "Cardápio público acessível" : "Cardápio público bloqueado"}
              </div>
            </button>
          ))}
        </div>
      </Section>

      {mode === "create" && (
        <Section title="Credenciais de acesso">
          <div className="rounded-xl border p-4 space-y-4 bg-muted/20">
            <div className="font-semibold text-sm">Admin do restaurante</div>
            <Input label="E-mail" type="email" value={v.admin_email} onChange={(x) => set({ admin_email: x })} required />
            <PasswordField
              label="Senha (mín. 8)" value={v.admin_password} show={showAdminPwd}
              onToggle={() => setShowAdminPwd((s) => !s)}
              onChange={(x) => set({ admin_password: x })}
              onGenerate={() => set({ admin_password: randomPassword(12) })}
              onCopy={() => { navigator.clipboard.writeText(v.admin_password); toast.success("Senha copiada"); }}
            />
          </div>
          <div className="rounded-xl border p-4 space-y-4 bg-muted/20">
            <div className="font-semibold text-sm">Cozinha (opcional)</div>
            <Input label="E-mail" type="email" value={v.cozinha_email} onChange={(x) => set({ cozinha_email: x })} />
            <PasswordField
              label="Senha" value={v.cozinha_password} show={showKitchenPwd}
              onToggle={() => setShowKitchenPwd((s) => !s)}
              onChange={(x) => set({ cozinha_password: x })}
              onGenerate={() => set({ cozinha_password: randomPassword(12) })}
              onCopy={() => { navigator.clipboard.writeText(v.cozinha_password); toast.success("Senha copiada"); }}
            />
          </div>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-5 space-y-4">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </div>
  );
}
function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid sm:grid-cols-2 gap-4">{children}</div>;
}
function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-xs font-medium text-muted-foreground">{children}</label>;
}
function Input({ label, value, onChange, type = "text", required }: { label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean }) {
  return (
    <div>
      <Label>{label}{required && <span className="text-destructive ml-0.5">*</span>}</Label>
      <input type={type} value={value} required={required} onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full px-3 py-2.5 rounded-lg border bg-card text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
    </div>
  );
}
function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-12 rounded-lg border cursor-pointer" />
        <input type="text" value={value} onChange={(e) => onChange(e.target.value)}
          className="flex-1 px-3 py-2 rounded-lg border bg-card text-sm" />
      </div>
    </div>
  );
}
function Toggle({ label, checked, onChange, disabled, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; hint?: string }) {
  return (
    <button type="button" disabled={disabled} onClick={() => onChange(!checked)}
      className={`flex items-center justify-between p-3 rounded-lg border transition ${
        disabled ? "opacity-50 cursor-not-allowed" : checked ? "border-primary bg-primary-light/40" : "hover:bg-muted/40"
      }`}>
      <div className="text-left">
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-muted-foreground mt-0.5">{hint}</div>}
      </div>
      <div className={`h-5 w-9 rounded-full p-0.5 transition ${checked ? "bg-primary" : "bg-muted"}`}>
        <div className={`h-4 w-4 rounded-full bg-white transition ${checked ? "translate-x-4" : ""}`} />
      </div>
    </button>
  );
}
function PasswordField({ label, value, onChange, show, onToggle, onGenerate, onCopy }: { label: string; value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void; onGenerate: () => void; onCopy: () => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1 flex gap-2">
        <div className="relative flex-1">
          <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
            className="w-full px-3 py-2.5 pr-10 rounded-lg border bg-card text-sm font-mono" />
          <button type="button" onClick={onToggle} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground">
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <button type="button" onClick={onGenerate} className="px-3 py-2.5 rounded-lg border hover:bg-muted text-sm inline-flex items-center gap-1">
          <RefreshCw className="h-3.5 w-3.5" /> Gerar
        </button>
        <button type="button" onClick={onCopy} disabled={!value} className="px-3 py-2.5 rounded-lg border hover:bg-muted text-sm inline-flex items-center gap-1 disabled:opacity-50">
          <Copy className="h-3.5 w-3.5" /> Copiar
        </button>
      </div>
    </div>
  );
}
