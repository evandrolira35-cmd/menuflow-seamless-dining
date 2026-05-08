import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, ChartBar, QrCode, Smartphone, Sparkles, Utensils } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MenuFlow — Cardápio digital, pedidos e cozinha em tempo real" },
      { name: "description", content: "Cardápio digital com QR code por mesa, pedidos ao vivo, painel da cozinha e gestão completa do restaurante." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Utensils className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold">MenuFlow</span>
          </div>
          <nav className="flex items-center gap-3 text-sm">
            <Link to="/admin/login" className="text-muted-foreground hover:text-foreground">Admin</Link>
            <Link to="/super-admin/login" className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary-hover">
              Super admin
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary-light px-3 py-1 text-xs font-medium text-primary border border-primary-border">
            <Sparkles className="h-3.5 w-3.5" /> SaaS para restaurantes modernos
          </span>
          <h1 className="mt-6 text-5xl font-bold tracking-tight md:text-6xl">
            O cardápio digital que <span className="text-primary">acelera</span> o seu salão.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            QR code por mesa, pedidos em tempo real direto pra cozinha e gestão completa do cardápio. Sem instalar nada.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-6 pb-20 md:grid-cols-3">
          {[
            { icon: QrCode, t: "QR codes por mesa", d: "Cliente escaneia e abre o cardápio direto no celular." },
            { icon: Bell, t: "Pedidos ao vivo", d: "Painel do admin e da cozinha atualizam em tempo real." },
            { icon: Smartphone, t: "Mobile first", d: "Experiência otimizada para o celular do cliente." },
            { icon: Utensils, t: "Cardápio completo", d: "Gerencie pratos, categorias, fotos e disponibilidade." },
            { icon: ChartBar, t: "Relatórios", d: "Faturamento, ticket médio e pratos mais vendidos." },
            { icon: Sparkles, t: "Plano flexível", d: "Básico R$ 79,90 ou Completo R$ 129,90." },
          ].map((f) => (
            <div key={f.t} className="rounded-lg border bg-card p-6">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 font-semibold">{f.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t bg-card">
        <div className="mx-auto max-w-6xl px-6 py-6 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} MenuFlow
        </div>
      </footer>
    </div>
  );
}
