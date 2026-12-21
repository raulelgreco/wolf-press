import { Fragment, useEffect, useState } from "react";
import { useDadosSite } from "../components/admin-ui";
import { LoboReporter, NOME_SISTEMA } from "../components/wolf-press";
import { Emblema, useMarcaPainel } from "../components/identidade";
import { api } from "../api";
import { useT } from "./idioma";
import { hrefDe, menuDe, type ItemMenu } from "./menu";
import { tipoDe } from "../tipos";
import { RotaPainel, useRota } from "./rota";
import { AbasTela } from "./abas-tela";
import { Estatisticas } from "./telas/estatisticas";
import { Traducao } from "./telas/ia";
import { Inicio } from "./telas/inicio";
import { Perfil } from "./telas/perfil";
import { Cadastrados } from "./telas/cadastrados";
import { ItensDaPagina } from "./telas/itens-pagina";
import { PaginasCriadas } from "./telas/paginas-criadas";
import { Aparencia, RodapeTela } from "./telas/aparencia";
import { Temas } from "./telas/temas";
import { Autores } from "./telas/autores";
import { Categorias } from "./telas/categorias";
import { MenusTela } from "./telas/menus";
import { IdiomasTela } from "./telas/idiomas";
import { EmailTela } from "./telas/email";
import { Lixeira } from "./telas/lixeira";
import { Demonstracao } from "./telas/demonstracao";
import { Atualizacoes } from "./telas/atualizacoes";
import { Materias } from "./telas/materias";
import { Mensagens } from "./telas/mensagens";
import { Imagens } from "./telas/midia";
import { Pagina } from "./telas/paginas";

// Ícones de traço (24×24) do menu do painel.
export const ICONE = {
  casa: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5",
  grafico: "M4 20V10m6 10V4m6 16v-7m4 7H2",
  texto: "M5 4h14v16H5zM8.5 8.5h7M8.5 12h7M8.5 15.5h4",
  imagem: "M3.5 5h17v14h-17zM3.5 16l5-5 4 4 3-3 5 5M15.5 9.5h.01",
  livro: "M4 5.5C6.5 4 9.5 4 12 5.5 14.5 4 17.5 4 20 5.5V19c-2.5-1.5-5.5-1.5-8 0-2.5-1.5-5.5-1.5-8 0zM12 5.5V19",
  pasta: "M3.5 7.5h17v11h-17zM8.5 7.5V5h7v2.5",
  microfone: "M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v3.5",
  foguete: "M12 3c3 2 4.5 5 4.5 8.5L14 16h-4l-2.5-4.5C7.5 8 9 5 12 3zM10 16l-2 4M14 16l2 4M12 9.5h.01",
  engrenagem: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3",
  pessoa: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5",
  envelope: "M3.5 5.5h17v13h-17zM3.5 6l8.5 7 8.5-7",
  escudo: "M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z",
  paragrafo: "M4 6h16M4 10h16M4 14h10M4 18h7",
  caixa: "M3.5 4.5h17l-1.5 4H5zM5 8.5l1 11h12l1-11M9.5 13h5",
  lixeira: "M4.5 6.5h15M9.5 6.5V4h5v2.5M6.5 6.5l1 13.5h9l1-13.5M10 10.5v6M14 10.5v6",
  pincel: "M14.5 4.5 19.5 9.5 12 17l-5-5zM7 12l-2.6 2.6c-1.2 1.2-.9 4.3-.9 4.3s3.1.3 4.3-.9L12 17",
  ferramenta: "M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z",
  idiomas: "M4 5h9M8.5 5V3.5M6 5c.5 3 2.5 5.5 5 7M11 5c-.5 3-3 6.5-6.5 8M13 20.5l4-10 4 10M14.5 17h5",
} as const;

export const Icone = ({ nome }: { nome: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={ICONE[nome as keyof typeof ICONE]} />
  </svg>
);

const hrefItem = (m: ItemMenu) => hrefDe({ tela: m.id, sub: m.subs?.[0]?.sub });

export function Painel({ onSair, papel = "admin" }: { onSair: () => void; papel?: string }) {
  return (
    <RotaPainel>
      <Moldura onSair={onSair} papel={papel} />
    </RotaPainel>
  );
}

// Ícone de cada página com itens no menu lateral, pelo tipo.
const ICONE_TIPO: Record<string, keyof typeof ICONE> = { publicacoes: "livro", trajetoria: "pasta", palestras: "microfone", portfolio: "foguete", galeria: "imagem", produtos: "caixa", repositorio: "pasta" };

function Moldura({ onSair, papel }: { onSair: () => void; papel: string }) {
  const MENU = menuDe(papel);
  const { t } = useT();
  const { nome: nomeSite } = useDadosSite();
  const { rota } = useRota();
  // Como os tipos de post no WordPress: cada página que tem itens ganha a sua entrada no menu (abaixo de Páginas).
  const [comItens, setComItens] = useState<{ id: string; title: string; tipo: string }[]>([]);
  useEffect(
    () => void api<{ id: string; title: string; tipo: string }[]>("/admin/paginas").then((l) => setComItens(l.filter((p) => tipoDe(p.tipo)?.itens))).catch(() => {}),
    [rota.tela, rota.sub],
  );
  const rotuloItem = (m: ItemMenu) => t[m.rotulo];
  const marca = useMarcaPainel();
  const [naoLidas, setNaoLidas] = useState(0);
  // Balão com os submenus de um item fechado, ao passar o mouse (computador), como no WordPress.
  const [balao, setBalao] = useState<{ id: string; top: number } | null>(null);
  useEffect(() => void api<{ naoLidas: number }>("/admin/resumo").then((r) => setNaoLidas(r.naoLidas)).catch(() => {}), [rota.tela]);
  // Versão nova do sistema: número 1 em Ferramentas (a consulta fica guardada no servidor, sem ir ao GitHub aqui).
  const [atualizacao, setAtualizacao] = useState(0);
  useEffect(() => void api<{ nova: string | null }>("/admin/atualizacoes/aviso").then((r) => setAtualizacao(r.nova ? 1 : 0)).catch(() => {}), [rota.tela]);
  const sair = (tudo: boolean) => async () => {
    await api(tudo ? "/auth/logout-all" : "/auth/logout", { method: "POST" }).catch(() => {});
    onSair();
  };
  const aberto = MENU.find((m) => m.id === rota.tela);
  const subAtual = (m: ItemMenu, sub?: string) => m.id === rota.tela && (rota.sub ?? "") === (sub ?? "");
  const daBalao = balao && MENU.find((m) => m.id === balao.id);
  return (
    <div className="grid min-h-dvh md:grid-cols-[16.5rem_1fr]">
      <aside
        className="relative z-10 overflow-hidden bg-terra-escura text-papel md:sticky md:top-0 md:flex md:h-dvh md:flex-col"
        style={{ backgroundImage: "linear-gradient(160deg, rgb(255 255 255 / 0.06), transparent 40%)" }}
        onMouseLeave={() => setBalao(null)}
      >
        <span aria-hidden className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full bg-mar/35 blur-2xl" />
        <span aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 size-64 rounded-full bg-lima/15 blur-3xl" />
        <a href="/" target="_blank" rel="noreferrer" className="relative flex items-center gap-3 px-5 pb-4 pt-5 md:pb-5 md:pt-7" title={t.abrirSite}>
          {marca === "site" ? <Emblema size={46} className="size-11 shrink-0" /> : marca === "sistema" ? <LoboReporter size={46} className="shrink-0" /> : <span className="size-11 shrink-0" />}
          <span className="grid min-w-0 leading-tight">
            <span className="truncate font-[family-name:var(--font-marca)] text-[1.45rem] font-bold">{nomeSite}</span>
            <span className="text-xs font-semibold tracking-[0.08em] text-lima/90 uppercase">{marca === "sistema" ? NOME_SISTEMA : t.painelDoSite}</span>
          </span>
        </a>
        <nav aria-label={t.secoesDoPainel} className="relative min-h-0 flex-1 overflow-y-auto px-3 pb-3 [scrollbar-color:rgb(250_251_240/0.25)_transparent] [scrollbar-width:thin] md:pb-6">
          {/* Celular: os menus numa fileira que rola para o lado e, embaixo, os submenus do menu aberto. */}
          <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none] md:grid md:gap-0.5 md:overflow-visible">
            {MENU.map((m) => {
              const ativo = m.id === rota.tela;
              return (
                <Fragment key={m.id}>
                <li onMouseEnter={(e) => setBalao(ativo || !m.subs ? null : { id: m.id, top: e.currentTarget.getBoundingClientRect().top })}>
                  <a
                    href={hrefItem(m)}
                    aria-current={ativo ? "page" : undefined}
                    className={`flex w-full items-center gap-3 whitespace-nowrap rounded-xl px-3 py-[0.45rem] text-left text-sm transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                      ativo ? "bg-lima font-semibold text-terra-escura shadow-[0_8px_20px_-10px_rgb(196_212_40/0.7)]" : "text-creme/85 hover:bg-papel/10 hover:text-papel"
                    }`}
                  >
                    <Icone nome={m.icone} />
                    {rotuloItem(m)}
                    {m.bolha && (m.bolha === "naoLidas" ? naoLidas : atualizacao) > 0 && (
                      <span className="ml-auto rounded-full bg-[#d4583f] px-1.5 text-[0.7rem] font-bold leading-[1.15rem] text-papel tabular-nums">
                        {m.bolha === "naoLidas" ? naoLidas : atualizacao}
                      </span>
                    )}
                  </a>
                  {ativo && m.subs && (
                    <ul className="mb-1.5 mt-1 hidden gap-px pl-[2.6rem] md:grid">
                      {m.subs.map((s) => (
                        <li key={s.rotulo}>
                          <a
                            href={hrefDe({ tela: m.id, sub: s.sub })}
                            aria-current={subAtual(m, s.sub) ? "page" : undefined}
                            className={`block rounded-lg px-2 py-1 text-[0.82rem] ${subAtual(m, s.sub) ? "font-semibold text-lima" : "text-creme/75 hover:text-papel"}`}
                          >
                            {t[s.rotulo]}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
                {m.id === "paginas" &&
                  comItens.map((p) => {
                    const ativoP = rota.tela === "itens" && rota.id === p.id;
                    return (
                      <li key={p.id}>
                        <a
                          href={hrefDe({ tela: "itens", id: p.id })}
                          aria-current={ativoP ? "page" : undefined}
                          className={`flex w-full items-center gap-3 whitespace-nowrap rounded-xl px-3 py-[0.45rem] text-left text-sm transition-[background-color,color,transform] duration-150 active:scale-[0.98] ${
                            ativoP ? "bg-lima font-semibold text-terra-escura shadow-[0_8px_20px_-10px_rgb(196_212_40/0.7)]" : "text-creme/85 hover:bg-papel/10 hover:text-papel"
                          }`}
                        >
                          <Icone nome={ICONE_TIPO[p.tipo] ?? "pasta"} />
                          <span className="truncate">{p.title}</span>
                        </a>
                        {ativoP && (
                          <ul className="mb-1.5 mt-1 hidden gap-px pl-[2.6rem] md:grid">
                            {[
                              { item: undefined, rotulo: t.todos },
                              { item: "novo", rotulo: t.adicionarNovo },
                            ].map((s) => (
                              <li key={s.rotulo}>
                                <a
                                  href={hrefDe({ tela: "itens", id: p.id, item: s.item })}
                                  aria-current={(rota.item === "novo") === (s.item === "novo") ? "page" : undefined}
                                  className={`block rounded-lg px-2 py-1 text-[0.82rem] ${(rota.item === "novo") === (s.item === "novo") ? "font-semibold text-lima" : "text-creme/75 hover:text-papel"}`}
                                >
                                  {s.rotulo}
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </Fragment>
              );
            })}
          </ul>
          {aberto?.subs && (
            <ul className="mt-2 flex gap-1 overflow-x-auto border-t border-papel/10 pt-2 [scrollbar-width:none] md:hidden">
              {aberto.subs.map((s) => (
                <li key={s.rotulo}>
                  <a
                    href={hrefDe({ tela: aberto.id, sub: s.sub })}
                    aria-current={subAtual(aberto, s.sub) ? "page" : undefined}
                    className={`block whitespace-nowrap rounded-lg px-3 py-1.5 text-[0.82rem] ${subAtual(aberto, s.sub) ? "bg-papel/15 font-semibold text-lima" : "text-creme/80"}`}
                  >
                    {t[s.rotulo]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>
        <div className="relative hidden gap-1 border-t border-papel/10 px-5 py-4 text-sm md:grid">
          <a href="/" target="_blank" rel="noreferrer" className="w-fit text-creme/80 hover:text-lima">
            {t.verSite}
          </a>
          <button className="w-fit text-left text-creme/80 hover:text-lima" onClick={sair(false)}>
            {t.sair}
          </button>
          <button className="w-fit text-left text-xs text-creme/55 hover:text-lima" title={t.sairTodosDica} onClick={sair(true)}>
            {t.sairTodos}
          </button>
        </div>
      </aside>
      {daBalao?.subs && (
        <ul
          className="fixed left-[16.5rem] z-20 hidden min-w-48 rounded-r-2xl bg-terra-escura p-2 text-sm text-creme shadow-2xl md:grid"
          style={{ top: balao?.top }}
          onMouseEnter={() => setBalao(balao)}
          onMouseLeave={() => setBalao(null)}
        >
          {daBalao.subs.map((s) => (
            <li key={s.rotulo}>
              <a href={hrefDe({ tela: daBalao.id, sub: s.sub })} onClick={() => setBalao(null)} className="block rounded-lg px-3 py-1.5 hover:bg-papel/10 hover:text-lima">
                {t[s.rotulo]}
              </a>
            </li>
          ))}
        </ul>
      )}
      <main className="relative min-w-0 overflow-hidden p-5 md:p-10">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full border-[14px] border-lima-clara/45" />
        <AbasTela tela={rota.tela}>
          <Tela />
        </AbasTela>
      </main>
    </div>
  );
}

function Tela() {
  const { rota } = useRota();
  const { tela, sub, id } = rota;
  if (tela === "painel") return sub === "estatisticas" ? <Estatisticas /> : <Inicio />;
  if (tela === "materias") return sub === "categorias" ? <Categorias /> : <Materias sub={sub} id={id} />;
  if (tela === "midia") return <Imagens enviar={sub === "enviar"} />;
  if (tela === "paginas") return <PaginasCriadas sub={sub} id={id} />;
  if (tela === "itens" && id) return <ItensDaPagina key={id} paginaId={id} item={rota.item} />;
  if (tela === "mensagens") return <Mensagens />;
  if (tela === "aparencia") return sub === "rodape" ? <RodapeTela /> : sub === "menus" ? <MenusTela /> : sub === "temas" ? <Temas /> : <Aparencia />;
  if (tela === "ferramentas") return sub === "demonstracao" ? <Demonstracao /> : sub === "atualizacoes" ? <Atualizacoes /> : <Lixeira />;
  if (tela === "usuarios") return sub === "autores" ? <Autores /> : sub === "cadastrados" ? <Cadastrados /> : <Perfil />;
  if (tela === "configuracoes") return sub === "ia" ? <Traducao /> : sub === "idiomas" ? <IdiomasTela /> : sub === "email" ? <EmailTela /> : <Pagina key="site" chave="site" />;
  return <Inicio />;
}
