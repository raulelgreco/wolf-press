import { useEffect, useState } from "react";
import { api, type Config, type Pagina } from "../../api";
import { esquecerDadosSite, msgErro, useAviso, useDadosSite } from "../../components/admin-ui";
import { LANGS } from "../../i18n";
import type { ItemMenu } from "../../menus";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

type Menus = Config["menus"];
/** Na tela o menu é uma lista plana com nível (0 ou 1): mover e recuar fica simples; vira árvore ao salvar. */
type Linha = Omit<ItemMenu, "filhos"> & { nivel: 0 | 1 };
const vazio = { pt: "", en: "", it: "", es: "" };

const plana = (m: ItemMenu[]): Linha[] => m.flatMap(({ filhos, ...i }) => [{ ...i, nivel: 0 as const }, ...(filhos ?? []).map(({ filhos: _, ...f }) => ({ ...f, nivel: 1 as const }))]);
function arvore(l: Linha[]): ItemMenu[] {
  const out: ItemMenu[] = [];
  for (const { nivel, ...i } of l) {
    if (nivel === 1 && out.length) out[out.length - 1]!.filhos.push({ ...i, filhos: [] });
    else out.push({ ...i, filhos: [] });
  }
  return out;
}

/** Aparência → Menus: o menu principal (cabeçalho) e o do rodapé, como os menus do WordPress. */
export function MenusTela() {
  const { t } = useT();
  const avisar = useAviso();
  const { categorias } = useDadosSite();
  const [menus, setMenus] = useState<Record<keyof Menus, Linha[]> | null>(null);
  const [paginas, setPaginas] = useState<Pagina[]>([]);
  const [qual, setQual] = useState<keyof Menus>("principal");
  const [novo, setNovo] = useState({ tipo: "pagina" as ItemMenu["tipo"], ref: "", rotulo: "" });
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    void api<Config>("/admin/config").then((c) => setMenus({ principal: plana(c.menus.principal), rodape: plana(c.menus.rodape) }));
    void api<Pagina[]>("/admin/paginas").then(setPaginas);
  }, []);
  if (!menus) return null;
  const lista = menus[qual];
  const mudar = (l: Linha[]) => setMenus({ ...menus, [qual]: l.map((x, i) => (i === 0 ? { ...x, nivel: 0 } : x)) });

  /** Nome do destino (rótulo padrão) e aviso quando ele não aparece no site. */
  const destino = (i: Linha): { nome: string; aviso?: string } => {
    if (i.tipo === "inicio") return { nome: t.paginaInicial };
    if (i.tipo === "link") return { nome: i.ref };
    if (i.tipo === "categoria") {
      const c = categorias.find((x) => x.chave === i.ref);
      return c ? { nome: c.nomes.pt } : { nome: i.ref, aviso: t.itemSumiu };
    }
    const p = paginas.find((x) => x.id === i.ref);
    return p ? { nome: p.title, aviso: p.published ? undefined : t.emRascunho } : { nome: "—", aviso: t.itemSumiu };
  };

  const mover = (i: number, d: -1 | 1) => {
    const l = [...lista];
    [l[i], l[i + d]] = [l[i + d]!, l[i]!];
    mudar(l);
  };
  function adicionar() {
    const ref = novo.tipo === "inicio" ? "" : novo.ref.trim();
    if (novo.tipo !== "inicio" && !ref) return;
    mudar([...lista, { tipo: novo.tipo, ref, rotulo: { ...vazio, pt: novo.tipo === "link" ? novo.rotulo.trim() : "" }, nivel: 0 }]);
    setNovo({ ...novo, ref: "", rotulo: "" });
  }
  async function salvar() {
    setSalvando(true);
    try {
      await api("/admin/config/menus", { method: "PUT", json: { principal: arvore(menus!.principal), rodape: arvore(menus!.rodape) } });
      esquecerDadosSite();
      avisar(t.menusSalvos);
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setSalvando(false);
    }
  }

  const botao = "btn btn-ghost !min-h-9 !px-3 text-sm";
  return (
    <div className="grid max-w-5xl gap-5">
      <Cabeca titulo={t.menus} />
      <p className="max-w-3xl text-sm text-terra/75">{t.menusDica}</p>
      <div role="tablist" className="flex gap-2">
        {(["principal", "rodape"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={qual === k} className={`btn !min-h-9 text-sm ${qual === k ? "" : "btn-ghost"}`} onClick={() => setQual(k)}>
            {k === "principal" ? t.menuPrincipal : t.menuRodape}
          </button>
        ))}
      </div>

      <div className="cartao-painel grid gap-3">
        <strong className="text-sm font-semibold text-terra-escura">{t.adicionarAoMenu}</strong>
        <div className="flex flex-wrap items-end gap-2">
          <select className="campo w-auto" aria-label={t.adicionarAoMenu} value={novo.tipo} onChange={(e) => setNovo({ tipo: e.target.value as ItemMenu["tipo"], ref: "", rotulo: "" })}>
            <option value="pagina">{t.itemPagina}</option>
            <option value="categoria">{t.categoria}</option>
            <option value="link">{t.itemLink}</option>
            <option value="inicio">{t.paginaInicial}</option>
          </select>
          {novo.tipo === "pagina" && (
            <select className="campo w-auto min-w-60" aria-label={t.itemPagina} value={novo.ref} onChange={(e) => setNovo({ ...novo, ref: e.target.value })}>
              <option value="">—</option>
              {paginas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (/{p.slug}){p.published ? "" : ` — ${t.emRascunho}`}
                </option>
              ))}
            </select>
          )}
          {novo.tipo === "categoria" && (
            <select className="campo w-auto min-w-60" aria-label={t.categoria} value={novo.ref} onChange={(e) => setNovo({ ...novo, ref: e.target.value })}>
              <option value="">—</option>
              {categorias.map((c) => (
                <option key={c.chave} value={c.chave}>
                  {c.nomes.pt}
                </option>
              ))}
            </select>
          )}
          {novo.tipo === "link" && (
            <>
              <input className="campo w-auto min-w-60" aria-label={t.enderecoDoLink} placeholder={t.enderecoDoLink} maxLength={300} value={novo.ref} onChange={(e) => setNovo({ ...novo, ref: e.target.value })} />
              <input className="campo w-auto" aria-label={t.rotuloDoItem} placeholder={t.rotuloDoItem} maxLength={60} value={novo.rotulo} onChange={(e) => setNovo({ ...novo, rotulo: e.target.value })} />
            </>
          )}
          <button type="button" className="btn !min-h-10 text-sm" onClick={adicionar}>
            {t.adicionar}
          </button>
        </div>
      </div>

      {lista.length === 0 ? (
        <p className="text-sm text-terra/75">{t.menuVazio}</p>
      ) : (
        <ol className="grid gap-3">
          {lista.map((it, i) => {
            const d = destino(it);
            const nome = it.rotulo.pt || d.nome;
            return (
              <li key={i} className={`cartao-painel grid gap-3 ${it.nivel ? "ml-10 border-l-4 border-lima" : ""}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <strong className="font-semibold text-terra-escura">{nome}</strong>
                  <span className="text-xs text-terra/60">
                    {it.tipo === "pagina" ? t.itemPagina : it.tipo === "categoria" ? t.categoria : it.tipo === "link" ? t.itemLink : t.paginaInicial}
                  </span>
                  {d.aviso && <span className="rounded-full bg-[#d4583f]/15 px-2 text-xs font-semibold text-[#a03a26]">{d.aviso}</span>}
                  <span className="ml-auto flex flex-wrap gap-1">
                    <button type="button" className={botao} disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`${t.subirItem}: ${nome}`}>
                      ↑
                    </button>
                    <button type="button" className={botao} disabled={i === lista.length - 1} onClick={() => mover(i, 1)} aria-label={`${t.descerItem}: ${nome}`}>
                      ↓
                    </button>
                    <button
                      type="button"
                      className={botao}
                      disabled={i === 0}
                      onClick={() => mudar(lista.map((x, j) => (j === i ? { ...x, nivel: x.nivel ? 0 : 1 } : x)))}
                      aria-label={`${it.nivel ? t.tirarDoSubmenu : t.tornarSubmenu}: ${nome}`}
                    >
                      {it.nivel ? "←" : "→"}
                    </button>
                    <button type="button" className={botao} onClick={() => mudar(lista.filter((_, j) => j !== i))} aria-label={`${t.remover}: ${nome}`}>
                      ✕
                    </button>
                  </span>
                </div>
                {it.tipo === "link" && (
                  <input
                    className="campo"
                    aria-label={`${t.enderecoDoLink} — ${nome}`}
                    maxLength={300}
                    value={it.ref}
                    onChange={(e) => mudar(lista.map((x, j) => (j === i ? { ...x, ref: e.target.value } : x)))}
                  />
                )}
                <div className="grid gap-2 sm:grid-cols-4">
                  {LANGS.map((l) => (
                    <label key={l} className="relative">
                      <span aria-hidden className="pointer-events-none absolute top-1.5 right-3 text-[0.65rem] font-bold uppercase tracking-wider text-terra/60">
                        {l}
                      </span>
                      <input
                        className="campo w-full"
                        aria-label={`${t.rotuloDoItem} (${l}) — ${nome}`}
                        placeholder={d.nome}
                        maxLength={60}
                        value={it.rotulo[l]}
                        onChange={(e) => mudar(lista.map((x, j) => (j === i ? { ...x, rotulo: { ...x.rotulo, [l]: e.target.value } } : x)))}
                      />
                    </label>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <button className="btn w-fit" disabled={salvando} onClick={() => void salvar()}>
        {salvando ? t.salvando : t.salvar}
      </button>
    </div>
  );
}
