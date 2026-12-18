import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Form, Link, NavLink, useLocation, useRouteLoaderData } from "react-router";
import type { Site, SiteData } from "../api";
import { Logo } from "./marca";
import { Redes } from "./redes";
import { comLang, LANGS, NOME_LANG, semLang, useCaminhoBase, useT } from "../i18n";
import { SECOES_PADRAO, secoesDoMenu, type SecaoId } from "../secoes";

const useSecoesCfg = () => useRouteLoaderData<SiteData>("routes/publico")?.config.secoes ?? SECOES_PADRAO;

/** Seções do menu (Aparência → Menu e seções): ordem, só as ligadas, nome no idioma da página. */
export function useSecoes() {
  const { t, lang } = useT();
  return secoesDoMenu(useSecoesCfg(), t, lang);
}

/** Nome e frase de abertura de uma seção: o que foi escrito no painel para este idioma, senão o padrão dado. */
export function useSecao(id: SecaoId) {
  const { lang } = useT();
  const s = useSecoesCfg().itens[id];
  return { nome: (padrao: string) => s.nome[lang] || padrao, texto: (padrao: string) => s.texto[lang] || padrao };
}

const ativo = (caminho: string, to: string) => {
  const path = semLang(caminho);
  if (to === "/") return path === "/";
  return to === "/noticias" ? path === "/noticias" || path.startsWith("/materias/") || path === "/busca" : path === to || path.startsWith(`${to}/`);
};

/** Seletor de idioma: PT e os idiomas ligados no painel, mantendo a página atual. Some se só houver português. */
export function Idiomas({ className = "" }: { className?: string }) {
  const { lang, t } = useT();
  const base = useCaminhoBase();
  const ativos = useRouteLoaderData<SiteData>("routes/publico")?.config.idiomas.ativos ?? [];
  const langs = LANGS.filter((l) => l === "pt" || ativos.includes(l));
  if (langs.length < 2) return null;
  return (
    <nav aria-label={t.idioma} className={`flex items-center ${className}`}>
      {langs.map((l, i) => (
        <span key={l} className="flex items-center">
          {i > 0 && <span aria-hidden className="px-1.5 text-terra/40">|</span>}
          <Link
            to={comLang(l, base)}
            hrefLang={l}
            lang={l}
            title={NOME_LANG[l]}
            aria-current={l === lang ? "true" : undefined}
            onClick={() => localStorage.setItem("idioma-escolhido", l)}
            className={`rounded px-1 py-0.5 text-[0.8rem] font-semibold uppercase ${l === lang ? "bg-lima text-terra-escura" : "text-terra hover:text-terra-escura"}`}
          >
            {l}
          </Link>
        </span>
      ))}
    </nav>
  );
}

/**
 * Menu do computador. O destaque lima é uma cópia da lista recortada (clip-path) sobre o item ativo:
 * a cor troca exatamente na borda enquanto o recorte desliza de um item a outro.
 */
function Pilula() {
  const { pathname } = useLocation();
  const { t, to } = useT();
  const lista = useRef<HTMLUListElement>(null);
  const secoes = useSecoes();
  const [clip, setClip] = useState<string | null>(null);

  useLayoutEffect(() => {
    const medir = () => {
      const ul = lista.current;
      const li = ul?.children[secoes.findIndex((s) => ativo(pathname, s.to))] as HTMLElement | undefined;
      if (!ul || !li) return setClip(null);
      const r = ul.offsetWidth - li.offsetLeft - li.offsetWidth;
      setClip(`inset(5px ${r + 2}px 5px ${li.offsetLeft + 2}px round 999px)`);
    };
    medir();
    // A fonte pode chegar depois e mudar a largura dos itens.
    void document.fonts?.ready.then(medir);
  }, [pathname, secoes]);

  const itens = (copia: boolean) =>
    secoes.map((s) => (
      <li key={s.to}>
        <NavLink
          to={to(s.to)}
          viewTransition
          end={s.to === "/"}
          tabIndex={copia ? -1 : undefined}
          className="flex h-12 items-center whitespace-nowrap px-4 text-[0.95rem] font-semibold"
        >
          {s.nome}
        </NavLink>
      </li>
    ));

  return (
    <nav aria-label={t.secoes} className="relative hidden lg:block">
      <ul ref={lista} className="flex text-terra">
        {itens(false)}
      </ul>
      <ul
        aria-hidden
        className="pointer-events-none absolute inset-0 flex bg-lima text-terra-escura transition-[clip-path] duration-[450ms] ease-[var(--ease-in-out)]"
        style={{ clipPath: clip ?? "inset(50%)", opacity: clip ? 1 : 0 }}
      >
        {itens(true)}
      </ul>
    </nav>
  );
}

export function Busca({ className = "", autoFocus = false }: { className?: string; autoFocus?: boolean }) {
  const { t, to } = useT();
  return (
    <Form action={to("/busca")} role="search" className={`relative ${className}`}>
      <label className="sr-only" htmlFor={autoFocus ? "busca-folha" : "busca-topo"}>
        {t.buscar}
      </label>
      <input
        id={autoFocus ? "busca-folha" : "busca-topo"}
        name="q"
        type="search"
        enterKeyHint="search"
        placeholder={t.buscar}
        maxLength={80}
        className="h-10 w-full rounded-full bg-white pl-10 pr-4 text-[16px] text-terra-escura shadow-[inset_0_0_0_1px_var(--color-linha)] outline-none transition-shadow focus:shadow-[inset_0_0_0_1.5px_var(--color-mar),0_0_0_4px_rgb(65_142_142/0.18)]"
      />
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-terra/70">
        <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </Form>
  );
}

/** Celular e tablet: folha que sobe de baixo. A folha é a única entrada; os itens já vêm dentro dela. */
function Folha() {
  const { t, to } = useT();
  const secoes = useSecoes();
  const [open, setOpen] = useState(false);
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const { pathname, search } = useLocation();
  useEffect(() => setOpen(false), [pathname, search]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        className="btn btn-ghost relative z-[60] bg-papel"
        aria-expanded={open}
        aria-controls="folha-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="relative block h-3 w-4" aria-hidden>
          <span className={`absolute left-0 top-0 h-0.5 w-4 rounded bg-current transition-transform duration-300 ease-[var(--ease-out)] ${open ? "translate-y-[5px] rotate-45" : ""}`} />
          <span className={`absolute bottom-0 left-0 h-0.5 w-4 rounded bg-current transition-transform duration-300 ease-[var(--ease-out)] ${open ? "-translate-y-[5px] -rotate-45" : ""}`} />
        </span>
        {open ? t.fechar : t.menu}
      </button>
      {/* Fora do cabeçalho: o desfoque dele (backdrop-filter) prenderia o "fixed" dentro do cabeçalho. */}
      {montado &&
        createPortal(
          <>
      <div
            className={`fixed inset-0 z-[25] bg-terra-escura/40 lg:hidden backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
            onClick={() => setOpen(false)}
          />
          <div
            id="folha-menu"
            inert={!open}
            className={`fixed inset-x-2 bottom-2 z-50 lg:hidden max-h-[85dvh] overflow-y-auto overscroll-contain rounded-[28px] bg-papel p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-[0_-20px_60px_rgb(59_51_39/0.3)] transition-transform duration-500 ease-[var(--ease-drawer)] ${open ? "translate-y-0" : "translate-y-[110%]"}`}
          >
            <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-terra/20" />
            <Busca className="mb-2" autoFocus />
            <Idiomas className="mb-2 justify-center py-2" />
            <ul className="grid">
              {secoes.map((s) => (
                <li key={s.to}>
                  <NavLink
                    to={to(s.to)}
                    end={s.to === "/"}
                    onClick={() => setOpen(false)}
                    className={`flex min-h-14 items-center rounded-2xl px-4 text-2xl font-bold tracking-[-0.02em] transition-transform active:scale-[0.98] ${ativo(pathname, s.to) ? "bg-lima text-terra-escura" : "text-terra-escura"}`}
                  >
                    {s.nome}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
          </>,
          document.body,
        )}
    </div>
  );
}

const HOJE = (locale: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date());

export function Cabecalho({ site }: { site: Site }) {
  const { t, to, locale } = useT();
  const [rolou, setRolou] = useState(false);
  useEffect(() => {
    const on = () => setRolou(window.scrollY > 48);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <>
      <div className="border-b border-linha bg-creme/60 text-[0.85rem]">
        <div className="container-site flex h-11 items-center justify-between gap-4">
          <p className="truncate first-letter:uppercase">{HOJE(locale)}</p>
          <Idiomas className="shrink-0 md:hidden" />
          <div className="hidden items-center gap-5 md:flex">
            <Idiomas />
            <Redes links={site.links.slice(0, 4)} modo="icone" className="-my-1 gap-1" itemClass="text-terra-escura hover:bg-lima/40" />
            <Busca className="w-60" />
          </div>
        </div>
      </div>
      <header
        className="sticky top-[var(--barra-admin,0px)] z-30 bg-papel/85 backdrop-blur-xl transition-shadow duration-300"
        style={{ viewTransitionName: "cabecalho", boxShadow: rolou ? "0 1px 0 var(--color-linha), 0 10px 30px -20px rgb(59 51 39 / 0.25)" : "0 1px 0 var(--color-linha)" }}
      >
        <div className="container-site flex h-[4.75rem] items-center sm:h-[6rem] justify-between gap-6">
          <Link to={to("/")} viewTransition className="rounded-full">
            <Logo name={site.name} tagline={site.tagline} />
          </Link>
          <Pilula />
          <Folha />
        </div>
      </header>
    </>
  );
}
