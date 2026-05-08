import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth-context";
import { Sparkles, LayoutDashboard, Store, LogOut, Loader2 } from "lucide-react";

export function SuperAdminLayout({ children }: { children: ReactNode }) {
  const { profile, loading, signOut, user } = useAuth();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (loading) return;
    if (!user) navigate({ to: "/super-admin/login" });
    else if (profile && profile.role !== "super_admin") navigate({ to: "/super-admin/login" });
  }, [user, profile, loading]);

  if (loading || !profile || profile.role !== "super_admin") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const items = [
    { to: "/super-admin", label: "Painel", icon: LayoutDashboard },
    { to: "/super-admin/restaurantes", label: "Restaurantes", icon: Store },
  ];

  return (
    <div className="min-h-screen flex bg-background">
      <aside className="w-60 border-r bg-card flex flex-col">
        <div className="h-16 flex items-center gap-2 px-5 border-b font-bold">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </span>
          [NOME]
        </div>
        <nav className="p-3 flex-1 space-y-1">
          {items.map((it) => {
            const active = path === it.to || (it.to !== "/super-admin" && path.startsWith(it.to));
            return (
              <Link key={it.to} to={it.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active ? "bg-primary-light text-primary" : "text-foreground hover:bg-muted"
                }`}>
                <it.icon className="h-4 w-4" />
                {it.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t">
          <div className="px-3 py-2 text-xs text-muted-foreground truncate">{profile.email}</div>
          <button onClick={async () => { await signOut(); navigate({ to: "/super-admin/login" }); }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-foreground hover:bg-muted">
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
