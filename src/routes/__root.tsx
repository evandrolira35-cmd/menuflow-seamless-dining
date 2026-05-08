import { Outlet, createRootRoute, HeadContent, Scripts, Link } from "@tanstack/react-router";
import "@/styles.css";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "App" },
    ],
  }),
  shellComponent: RootShell,
  notFoundComponent: () => (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3">
      <h1 className="text-2xl font-bold">404</h1>
      <Link to="/" className="text-primary underline">Voltar</Link>
    </div>
  ),
});

function RootShell() {
  return (
    <html lang="pt-BR">
      <head><HeadContent /></head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
