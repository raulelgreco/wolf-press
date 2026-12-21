import { useEffect } from "react";
import { isbot } from "isbot";
import { Link, Outlet, redirect, useLocation, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/publico";
import { api, qLang, type SiteData } from "../api";
import { Cabecalho, Idiomas, useMenu } from "../components/menu";
import { Logo, Mascote } from "../components/marca";
import { Redes } from "../components/redes";
import { ImagemMidia } from "../components/identidade";
import { BarraAdmin } from "../components/barra-admin";
import { WhatsAppConversa } from "../components/whatsapp-conversa";
import logoAgenzia from "../assets/agenzia-italia.svg?url";
import { comLang, isLang, langDoCaminho, LOCALE, semLang, useT } from "../i18n";

/** Escolha feita no seletor PT | EN | IT | ES: depois dela, o site nunca mais troca o idioma sozinho. */
export const IDIOMA_ESCOLHIDO = "idioma-escolhido";
let primeiraVisita = true;

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  // Prefixo de idioma vem do endereço (/en, /it, /es); português fica na raiz.
  const l = langDoCaminho(new URL(request.url).pathname);
  const params = { lang: l === "pt" ? undefined : l };
  const dados = api<SiteData>(`/site${qLang(params.lang)}`);
  // Idioma desligado no painel: o endereço não existe.
  const ativos: string[] = (await dados).config.idiomas.ativos;
  if (params.lang && !ativos.includes(params.lang)) throw new Response("", { status: 404 });
  // Só na chegada ao site, num endereço em português, e se a pessoa nunca escolheu idioma:
  // abre no idioma do país dela. Links com idioma (/en/...) abrem sempre como estão.
  if (primeiraVisita) {
    primeiraVisita = false;
    // Robôs de busca nunca são redirecionados: cada idioma tem o seu endereço.
    if (!params.lang && !localStorage.getItem(IDIOMA_ESCOLHIDO) && !isbot(navigator.userAgent)) {
      const geo = await api<{ lang: string | null }>("/geo").catch(() => ({ lang: null }));
      if (isLang(geo.lang) && geo.lang !== "pt" && ativos.includes(geo.lang)) {
        const url = new URL(request.url);
        throw redirect(comLang(geo.lang, url.pathname) + url.search);
      }
    }
  }
  return dados;
}

/** Conta a página vista (só contadores no servidor; nada de cookie). A 1ª da aba leva a origem da visita. */
function contarVisita(caminho: string) {
  if (navigator.webdriver || isbot(navigator.userAgent)) return;
  const nova = !sessionStorage.getItem("visita");
  sessionStorage.setItem("visita", "1");
  void fetch("/api/visita", {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ caminho, nova, ref: nova ? document.referrer : undefined }),
  }).catch(() => {});
}

export const useSite = () => useRouteLoaderData<typeof clientLoader>("routes/publico") as SiteData;

/** Links em linha separados por "|" (o separador é decorativo: leitores de tela leem só os links). */
function Linha({ children }: { children: React.ReactNode[] }) {
  return (
    <ul className="flex flex-wrap items-center gap-y-2">
      {children.map((c, i) => (
        <li key={i} className="flex items-center">
          {i > 0 && (
            <span aria-hidden className="px-3 text-creme/35">
              |
            </span>
          )}
          {c}
        </li>
      ))}
    </ul>
  );
}

/** "Desenvolvido por" do rodapé, conforme Aparência → Rodapé. */
function Credito({ texto }: { texto: string }) {
  const c = useSite().config.rodape.credito;
  if (!c.ligado || !c.nome) return null;
  const marca =
    c.logo === "agenzia" ? (
      <img src={logoAgenzia} alt={c.nome} width={124} height={20} className="h-5 w-auto opacity-85 transition-opacity group-hover:opacity-100" />
    ) : c.logo ? (
      <ImagemMidia id={c.logo} alt={c.nome} className="h-5 w-auto opacity-85 transition-opacity group-hover:opacity-100" />
    ) : (
      <span className="font-semibold text-creme">{c.nome}</span>
    );
  const classe = "group flex items-center gap-2.5 text-creme/75 hover:text-creme";
  return c.link ? (
    <a href={c.link} target="_blank" rel="noopener" className={classe}>
      {texto}
      {marca}
    </a>
  ) : (
    <span className={classe}>
      {texto}
      {marca}
    </span>
  );
}

export default function Publico() {
  const { site } = useSite();
  const { t, to, lang } = useT();
  const { itens: rodape } = useMenu("rodape");
  useEffect(() => {
    document.documentElement.lang = LOCALE[lang];
  }, [lang]);
  const { pathname } = useLocation();
  useEffect(() => contarVisita(pathname), [pathname]);
  return (
    <>
      <a href="#conteudo" className="btn btn-lima sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">
        {t.pular}
      </a>
      <BarraAdmin />
      <Cabecalho site={site} />
      <main id="conteudo" className="min-h-[70dvh]">
        <Outlet />
      </main>
      <footer className="relative mt-40 bg-terra text-creme">
        {/* O mascote sentado na borda do rodapé, olhando para quem chegou ao fim da página. */}
        <Mascote size={120} className="absolute -top-[136px] right-[clamp(1.25rem,6vw,6rem)]" />
        <div className="container-site grid gap-10 pt-14 pb-10">
          <div>
            <Logo name={site.name} claro />
            <p className="mt-3 text-creme/80">{site.tagline}</p>
            {site.email && (
              <a href={`mailto:${site.email}`} className="link mt-4 inline-block font-medium text-lima-clara">
                {site.email}
              </a>
            )}
          </div>
          {rodape.length > 0 && (
            <nav aria-label={t.secoes} className="font-medium">
              <Linha>
                {rodape.map((s, i) =>
                  s.to.startsWith("/") ? (
                    <Link key={`${i}${s.to}`} to={to(s.to)} viewTransition className="link">
                      {s.nome}
                    </Link>
                  ) : (
                    <a key={`${i}${s.to}`} href={s.to} target="_blank" rel="noopener noreferrer" className="link">
                      {s.nome}
                    </a>
                  ),
                )}
              </Linha>
            </nav>
          )}
          {site.links.length > 0 && (
            <nav aria-label={t.redes} className="text-creme/85">
              <Redes links={site.links} modo="icone" itemClass="bg-creme/10 text-creme hover:bg-lima hover:text-terra-escura" />
            </nav>
          )}
        </div>
        <div className="border-t border-creme/15">
          <div className="container-site flex flex-wrap items-center justify-between gap-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-sm text-creme/75">
            <p>
              © {new Date().getFullYear()} {site.name}. {t.direitos}{" "}
              <Link to={to("/privacidade")} viewTransition className="link ml-2 text-creme">
                {t.privacidade}
              </Link>
            </p>
            <Credito texto={t.desenvolvidoPor} />
            <Idiomas className="[&_a]:text-creme [&_a[aria-current]]:text-terra-escura [&_span[aria-hidden]]:text-creme/35" />
          </div>
        </div>
      </footer>
      <WhatsAppConversa numero={site.whatsapp ?? ""} nomeSite={site.name} />
    </>
  );
}
