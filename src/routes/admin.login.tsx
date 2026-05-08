import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Utensils } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/login")({ component: AdminLogin });

function AdminLogin() {
  const { signIn, refreshRoles } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setBlocked(null);
    const { error } = await signIn(email, password);
    if (error) { toast.error(error); setLoading(false); return; }
    await refreshRoles();
    const { data: ur } = await supabase
      .from("user_roles")
      .select("restaurant_id, role")
      .eq("role", "restaurant_admin")
      .maybeSingle();
    if (!ur?.restaurant_id) {
      toast.error("Esta conta não é admin de nenhum restaurante.");
      await supabase.auth.signOut();
      setLoading(false);
      return;
    }
    const { data: r } = await supabase.from("restaurants").select("status, nome").eq("id", ur.restaurant_id).single();
    if (r?.status === "bloqueado") {
      setBlocked(r.nome);
      await supabase.auth.signOut();
      setLoading(false);
      return;
    }
    navigate({ to: "/admin/dashboard" });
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
          <h1 className="text-xl font-semibold">Admin do restaurante</h1>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div><Label>E-mail</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><Label>Senha</Label><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar"}
            </Button>
          </form>
          {blocked && (
            <div className="mt-4 rounded-md border border-destructive bg-destructive-light p-3 text-sm text-destructive">
              <strong>{blocked}</strong> está com acesso suspenso. Entre em contato com o suporte do MenuFlow.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
