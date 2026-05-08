import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Utensils, Loader2, ShieldCheck } from "lucide-react";
import { promoteSuperAdmin, superAdminSignupAllowed } from "@/lib/admin.functions";
import { useServerFn } from "@tanstack/react-start";

export const Route = createFileRoute("/super-admin/login")({ component: SALogin });

function SALogin() {
  const { signIn, refreshRoles } = useAuth();
  const navigate = useNavigate();
  const promote = useServerFn(promoteSuperAdmin);
  const checkAllowed = useServerFn(superAdminSignupAllowed);

  const [signupAllowed, setSignupAllowed] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    checkAllowed({}).then((r) => setSignupAllowed(r.allowed)).catch(() => setSignupAllowed(false));
  }, [checkAllowed]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    if (mode === "signup") {
      if (!signupAllowed) {
        toast.error("Cadastro de super admin não está disponível.");
        setLoading(false);
        return;
      }
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/super-admin/login` },
      });
      if (error) { toast.error(error.message); setLoading(false); return; }
      toast.success("Conta criada. Faça login para continuar.");
      setMode("login");
      setLoading(false);
      return;
    }
    const { error } = await signIn(email, password);
    if (error) { toast.error(error); setLoading(false); return; }
    await refreshRoles();
    const { data } = await supabase.from("user_roles").select("role").eq("role", "super_admin");
    if (!data || data.length === 0) {
      // No super admin yet — show token field (only if signup is still allowed)
      if (signupAllowed) {
        setShowSetup(true);
        toast.warning("Insira o token de ativação para concluir o setup.");
      } else {
        toast.error("Esta conta não tem acesso de super admin.");
        await supabase.auth.signOut();
      }
      setLoading(false);
      return;
    }
    navigate({ to: "/super-admin/dashboard" });
  };

  const onPromote = async () => {
    if (!setupToken.trim()) { toast.error("Informe o token de ativação."); return; }
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Faça login antes de ativar.");
      await promote({ data: { setup_token: setupToken.trim(), access_token: token } });
      await refreshRoles();
      toast.success("Acesso de super admin ativado.");
      navigate({ to: "/super-admin/dashboard" });
    } catch (e: any) {
      toast.error(e?.message ?? "Token inválido");
    } finally { setLoading(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Utensils className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold">MenuFlow</span>
        </Link>
        <div className="rounded-lg border bg-card p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-semibold">Super Admin</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">Acesso restrito ao operador do sistema.</p>

          {signupAllowed && (
            <div className="mt-4 flex gap-2 rounded-md bg-muted p-1 text-sm">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`flex-1 rounded px-3 py-1.5 ${mode === "login" ? "bg-background font-medium shadow" : "text-muted-foreground"}`}
              >Entrar</button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`flex-1 rounded px-3 py-1.5 ${mode === "signup" ? "bg-background font-medium shadow" : "text-muted-foreground"}`}
              >Criar conta</button>
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <Label>E-mail</Label>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <div>
              <Label>Senha</Label>
              <Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : (mode === "signup" ? "Criar conta" : "Entrar")}
            </Button>
          </form>

          {showSetup && (
            <div className="mt-6 rounded-md border bg-muted/40 p-4">
              <p className="text-sm font-medium">Ativar acesso de super admin</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Cole o token de ativação configurado no servidor.
              </p>
              <Input
                className="mt-2"
                type="password"
                placeholder="Token de ativação"
                value={setupToken}
                onChange={(e) => setSetupToken(e.target.value)}
                autoComplete="off"
              />
              <Button onClick={onPromote} disabled={loading} className="mt-2 w-full">
                Ativar acesso
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
