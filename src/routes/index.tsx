import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChefHat, QrCode, Smartphone, Zap, Check, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "[NOME] — Cardápio digital com QR code para restaurantes" },
      { name: "description", content: "Plataforma SaaS de cardápio digital. Mesa com QR code, pedidos pelo celular do cliente e painel da cozinha em tempo real." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Sparkles className="h-4 w-4" />
            </span>
            [NOME]
          </div>
          <nav className="flex items-center gap-3 text-sm">
            <Link to="/admin/login" className="px-3 py-2 rounded-lg hover:bg-muted">Restaurante</Link>
            <Link to="/super-admin/login" className="px-3 py-2 rounded-lg hover:bg-muted">Super admin</Link>
          </nav>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 py-20 lg:py-28">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-border bg-primary-light text-primary px-3 py-1 text-xs font-semibold">
              <Zap className="h-3.5 w-3.5" /> Multi-tenant SaaS
            </span>
            <h1 className="mt-5 text-5xl lg:text-6xl font-bold leading-[1.05] tracking-tight">
              Seu cardápio inteiro<br /> em um <span className="text-primary">QR code.</span>
            </h1>
            <p className="mt-5 text-lg text-muted-foreground max-w-lg">
              Substitua o cardápio físico, acabe com erro de anotação e receba pedidos direto no painel da cozinha.
              Pronto para hamburguerias, pizzarias, bares e restaurantes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/admin/login" className="inline-flex items-center gap-2 px-5 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary-hover transition">
                Acessar painel <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#planos" className="inline-flex items-center gap-2 px-5 py-3 border rounded-lg font-semibold hover:bg-muted transition">
                Ver planos
              </a>
            </div>
          </div>
          <div className="relative">
            <div className="aspect-[4/5] rounded-3xl bg-gradient-to-br from-primary/10 via-primary-light to-card border p-8 flex items-center justify-center">
              <div className="rounded-2xl bg-card border shadow-sm p-6 w-full max-w-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-10 rounded-full bg-primary" />
                  <div>
                    <div className="font-semibold">Restaurante</div>
                    <div className="text-xs text-muted-foreground">Mesa 12</div>
                  </div>
                </div>
                {[1,2,3].map(i => (
                  <div key={i} className="flex justify-between items-center py-3 border-t">
                    <div>
                      <div className="font-medium text-sm">Prato {i}</div>
                      <div className="text-xs text-muted-foreground">Descrição rápida</div>
                    </div>
                    <div className="text-sm font-semibold text-primary">R$ {(20 + i * 5).toFixed(2)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y bg-card">
        <div className="max-w-6xl mx-auto px-6 py-16 grid md:grid-cols-3 gap-8">
          {[
            { icon: QrCode, t: "QR Code por mesa", d: "Cliente escaneia, abre o cardápio. Sem app, sem cadastro." },
            { icon: Smartphone, t: "Pedido pelo celular", d: "Cliente escolhe e envia direto para a cozinha." },
            { icon: ChefHat, t: "Painel da cozinha", d: "Pedidos em tempo real com som de notificação." },
          ].map((f, i) => (
            <div key={i} className="space-y-3">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-light text-primary">
                <f.icon className="h-6 w-6" />
              </div>
              <div className="font-semibold text-lg">{f.t}</div>
              <p className="text-muted-foreground text-sm">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="planos" className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl lg:text-4xl font-bold text-center">Planos simples, sem letras miúdas</h2>
        <p className="text-center text-muted-foreground mt-3">Escolha o que faz sentido para o seu restaurante.</p>
        <div className="mt-12 grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {[
            { nome: "Básico", preco: "R$ 79,90", per: "/mês", recursos: ["Cardápio digital", "QR code por mesa", "Visualização dos pratos"], destaque: false },
            { nome: "Completo", preco: "R$ 129,90", per: "/mês", recursos: ["Tudo do Básico", "Pedido direto pelo celular", "Painel da cozinha", "Recursos avançados"], destaque: true },
          ].map((p, i) => (
            <div key={i} className={`rounded-2xl border p-8 ${p.destaque ? "border-primary bg-primary-light/40 relative" : "bg-card"}`}>
              {p.destaque && <div className="absolute -top-3 left-8 bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full">Mais popular</div>}
              <div className="font-semibold text-lg">{p.nome}</div>
              <div className="mt-3 flex items-end gap-1">
                <span className="text-4xl font-bold">{p.preco}</span>
                <span className="text-muted-foreground mb-1">{p.per}</span>
              </div>
              <ul className="mt-6 space-y-3">
                {p.recursos.map((r) => (
                  <li key={r} className="flex items-center gap-3 text-sm">
                    <Check className="h-4 w-4 text-success" /> {r}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t bg-card">
        <div className="max-w-6xl mx-auto px-6 py-8 text-sm text-muted-foreground flex justify-between">
          <div>© [NOME]</div>
          <div className="flex gap-4">
            <Link to="/admin/login">Restaurante</Link>
            <Link to="/super-admin/login">Super admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
