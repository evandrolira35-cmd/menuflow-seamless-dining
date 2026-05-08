import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { promoteSuperAdmin, superAdminExists } from "@/lib/super-admin.functions";
import { Sparkles, Lock, Mail, KeyRound, Loader2 } from "lucide-react";

export const Route = createFileRoute("/super-admin/login")({
  head: () => ({
    meta: [
      { title: "Acesso" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: SuperAdminLogin,
});

function SuperAdminLogin() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const existsFn = useServerFn(superAdminExists);
  const promoteFn = useServerFn(promoteSuperAdmin);
  const { data: existsData } = useQuery({ queryKey: ["sa-exists"], queryFn: () => existsFn() });
  const [mode, setMode] = useState<"login" | "setup">("login");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);

  const setupAvailable = existsData?.exists === false;

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(email, pwd);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão inválida");
      const { data: prof } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (prof?.role !== "super_admin") {
        await supabase.auth.signOut();
        throw new Error("Acesso restrito");
      }
      navigate({ to: "/super-admin" });
    } catch (e: any) {
      toast.error(e?.message || "Falha no login");
    } finally { setLoading(false); }
  }

  async function onSetup(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({ email, password: pwd });
      if (error) throw error;
      if (!data.session) {
        const { error: e2 } = await supabase.auth.signInWithPassword({ email, password: pwd });
        if (e2) throw e2;
      }
      await promoteFn({ data: { setup_token: token } });
      toast.success("Super admin criado com sucesso");
      navigate({ to: "/super-admin" });
    } catch (e: any) {
      toast.error(e?.message || "Falha ao criar super admin");
    } finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg justify-center mb-8">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </span>
          [NOME]
        </Link>
        <div className="rounded-2xl border bg-card p-8 shadow-sm">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Lock className="h-3.5 w-3.5" /> Área restrita
          </div>
          <h1 className="text-2xl font-bold">{mode === "login" ? "Super admin" : "Configurar super admin"}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {mode === "login" ? "Entre para gerenciar os restaurantes." : "Cadastre o primeiro super administrador."}
          </p>

          <form onSubmit={mode === "login" ? onLogin : onSetup} className="mt-6 space-y-4">
            <Field icon={Mail} type="email" placeholder="E-mail" value={email} onChange={setEmail} required />
            <Field icon={KeyRound} type="password" placeholder="Senha" value={pwd} onChange={setPwd} required minLength={8} />
            {mode === "setup" && (
              <Field icon={Lock} type="password" placeholder="Token de configuração" value={token} onChange={setToken} required />
            )}
            <button disabled={loading} className="w-full inline-flex justify-center items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground font-semibold py-3 rounded-lg transition disabled:opacity-50">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Entrar" : "Criar super admin"}
            </button>
          </form>

          {setupAvailable && (
            <button onClick={() => setMode(mode === "login" ? "setup" : "login")}
              className="mt-4 w-full text-sm text-muted-foreground hover:text-primary transition">
              {mode === "login" ? "Criar primeiro super admin" : "Já tenho conta"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ icon: Icon, ...props }: any) {
  return (
    <div className="relative">
      <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <input
        {...props}
        onChange={(e) => props.onChange(e.target.value)}
        className="w-full pl-10 pr-3 py-3 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm"
      />
    </div>
  );
}
