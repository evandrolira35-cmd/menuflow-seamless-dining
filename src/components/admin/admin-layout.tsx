import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard, Bell, Utensils, Tag, QrCode, ChartBar, Settings, LogOut, Loader2, ChefHat, History,
} from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, roles, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const restaurantId = roles.find((r) => r.role === "restaurant_admin")?.restaurant_id;
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!loading && (!user || !restaurantId)) navigate({ to: "/admin/login" });
  }, [user, restaurantId, loading, navigate]);

  const { data: rest } = useQuery({
    queryKey: ["admin-rest", restaurantId],
    queryFn: async () => {
      const { data } = await supabase.from("restaurants").select("nome, status").eq("id", restaurantId!).single();
      return data;
    },
    enabled: !!restaurantId,
  });

  useEffect(() => {
    if (!restaurantId) return;
    const load = async () => {
      const { count } = await supabase
        .from("orders").select("id", { count: "exact", head: true })
        .eq("restaurant_id", restaurantId).eq("status", "novo").eq("visualizado", false);
      setUnread(count ?? 0);
    };
    load();
    const ch = supabase.channel(`admin-orders-${restaurantId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `restaurant_id=eq.${restaurantId}` }, load)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "waiter_calls", filter: `restaurant_id=eq.${restaurantId}` }, async (payload: any) => {
        const { data: t } = await supabase.from("tables").select("numero").eq("id", payload.new.table_id).maybeSingle();
        toast.warning(`🔔 Garçom chamado — Mesa ${t?.numero ?? "?"}`, { duration: 8000 });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [restaurantId]);

  if (loading || !restaurantId) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>;

  const items = [
    { to: "/admin/dashboard", label: "Painel", icon: LayoutDashboard },
    { to: "/admin/orders", label: "Pedidos ao vivo", icon: Bell, badge: unread },
    { to: "/admin/menu", label: "Cardápio", icon: ChefHat },
    { to: "/admin/categories", label: "Categorias", icon: Tag },
    { to: "/admin/tables", label: "Mesas e QR", icon: QrCode },
    { to: "/admin/history", label: "Histórico", icon: History },
    { to: "/admin/reports", label: "Relatórios", icon: ChartBar },
    { to: "/admin/settings", label: "Configurações", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="w-60 border-r bg-card">
        <div className="flex items-center gap-2 border-b px-5 py-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Utensils className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold">MenuFlow</div>
            <div className="text-[11px] text-muted-foreground truncate max-w-[150px]">{rest?.nome}</div>
          </div>
        </div>
        <nav className="p-2">
          {items.map((it) => {
            const active = path.startsWith(it.to);
            return (
              <Link key={it.to} to={it.to} className={`flex items-center justify-between gap-2 rounded-md px-3 py-2 text-sm ${active ? "bg-primary-light text-primary font-medium" : "text-muted-foreground hover:bg-muted"}`}>
                <span className="flex items-center gap-2">
                  <it.icon className="h-4 w-4" /> {it.label}
                </span>
                {it.badge ? <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">{it.badge}</span> : null}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="flex-1 flex flex-col">
        <header className="flex items-center justify-between border-b bg-card px-6 py-3">
          <div className="text-sm text-muted-foreground">{rest?.nome}</div>
          <div className="flex items-center gap-3">
            <span className="text-sm">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={() => signOut().then(() => navigate({ to: "/admin/login" }))}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
