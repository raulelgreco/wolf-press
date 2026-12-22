import { useEffect } from "react";
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation } from "react-router";
import { AvisoVersao } from "./components/aviso-versao";
import { comLang, DICT, langDoCaminho } from "./i18n";
import type { Route } from "./+types/root";
import "./styles/app.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#fafbf0" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  // O servidor manda título, descrição e prévias prontos (SEO); o título passa a ser cuidado pelo React a cada página.
  useEffect(() => document.querySelectorAll("title[data-seo]").forEach((e) => e.remove()), []);
  return (
    <>
      <Outlet />
      <AvisoVersao />
    </>
  );
}

/** Tela enquanto o site carrega: só um ponto lima respirando. */
export function HydrateFallback() {
  return (
    <div className="grid min-h-dvh place-items-center" aria-busy="true">
      <div className="size-14 animate-pulse rounded-full bg-lima" />
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const lang = langDoCaminho(useLocation().pathname);
  const t = DICT[lang];
  const nf = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="container-site grid min-h-dvh place-content-start gap-6 py-24">
      <p className="text-[clamp(5rem,16vw,10rem)] font-bold leading-none tracking-[-0.05em] text-lima">{nf ? "404" : "!"}</p>
      <h1 className="max-w-xl text-3xl font-semibold">{nf ? t.naoEncontrada : t.erroPagina}</h1>
      <a href={comLang(lang, "/")} className="btn w-fit">
        {t.voltarInicio}
      </a>
    </main>
  );
}
