import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Mail, KeyRound, Loader2 } from "lucide-react";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title: "Login do restaurante — [NOME]" }] }),
  component: AdminLogin,
});

function AdminLogin() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await signIn(email, pwd);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sessão inválida");
      const { data: prof } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
      if (prof?.role === "restaurant_admin") navigate({ to: "/admin/dashboard" });
      else if (prof?.role === "cozinha") navigate({ to: "/admin/cozinha" });
      else { await supabase.auth.signOut(); throw new Error("Acesso restrito"); }
    } catch (e: any) {
      toast.error(e?.message || "Falha no login");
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
          <h1 className="text-2xl font-bold">Painel do restaurante</h1>
          <p className="text-sm text-muted-foreground mt-1">Entre com suas credenciais.</p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <Field icon={Mail} type="email" placeholder="E-mail" value={email} onChange={setEmail} required />
            <Field icon={KeyRound} type="password" placeholder="Senha" value={pwd} onChange={setPwd} required />
            <button disabled={loading} className="w-full inline-flex justify-center items-center gap-2 bg-primary hover:bg-primary-hover text-primary-foreground font-semibold py-3 rounded-lg transition disabled:opacity-50">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />} Entrar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function Field({ icon: Icon, ...props }: any) {
  return (
    <div className="relative">
      <Icon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <input {...props} onChange={(e) => props.onChange(e.target.value)}
        className="w-full pl-10 pr-3 py-3 rounded-lg border bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary text-sm" />
    </div>
  );
}
