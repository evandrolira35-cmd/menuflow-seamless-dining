import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background text-foreground">
      <div className="text-center space-y-3">
        <h1 className="text-4xl font-bold">Projeto limpo</h1>
        <p className="text-muted-foreground">Pronto para começar do zero.</p>
      </div>
    </main>
  );
}
