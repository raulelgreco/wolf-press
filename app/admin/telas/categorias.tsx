import { useEffect, useState } from "react";
import { api, ApiError, type Config } from "../../api";
import { esquecerDadosSite, msgErro, useAviso } from "../../components/admin-ui";
import { COR_TEMA, EtiquetaTema } from "../../components/tema";
import type { Categoria } from "../../temas";
import { Cabeca } from "../ui";
import { useT } from "../idioma";
import { slugify } from "../util";

type Nomes = Categoria["nomes"];
type Sub = { chave: string; nomes: Nomes };
const LINGUAS = [
  ["pt", "idiomaPortugues"],
  ["en", "idiomaIngles"],
  ["it", "idiomaItaliano"],
  ["es", "idiomaEspanhol"],
] as const;
const VAZIO: Nomes = { pt: "", en: "", it: "", es: "" };
const CORES = Object.keys(COR_TEMA) as Categoria["cor"][];

/** Chave nova a partir do nome em português, sem repetir as que já existem. */
export function chaveNova(nome: string, usadas: string[]) {
  const base = slugify(nome).slice(0, 36).replace(/-+$/, "") || "categoria";
  let c = base;
  for (let i = 2; usadas.includes(c); i++) c = `${base}-${i}`;
  return c;
}

/** Os 4 nomes (pt obrigatório; os outros vazios = usa o português). */
function CamposNomes({ nomes, onChange, rotulo }: { nomes: Nomes; onChange: (n: Nomes) => void; rotulo: string }) {
  const { t } = useT();
  return (
    <div className="grid gap-2 sm:grid-cols-4">
      {LINGUAS.map(([l, nome]) => (
        <label key={l} className="relative">
          <span aria-hidden className="pointer-events-none absolute top-1.5 right-3 text-[0.65rem] font-bold uppercase tracking-wider text-terra/60">
            {l}
          </span>
        <input
          className="campo w-full"
          aria-label={`${rotulo} — ${t[nome]}`}
          placeholder={l === "pt" ? t[nome] : `${t[nome]} (${t.opcional})`}
          required={l === "pt"}
          maxLength={60}
          value={nomes[l]}
          onChange={(e) => onChange({ ...nomes, [l]: e.target.value })}
        />
        </label>
      ))}
    </div>
  );
}

/** Matérias → Categorias: categorias e subcategorias das matérias, com nome nos 4 idiomas e cor da etiqueta. */
export function Categorias() {
  const { t } = useT();
  const avisar = useAviso();
  const [lista, setLista] = useState<Categoria[] | null>(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => void api<Config>("/admin/config").then((c) => setLista(c.categorias.lista)), []);
  if (!lista) return null;

  const mudar = (i: number, c: Partial<Categoria>) => setLista(lista.map((x, j) => (j === i ? { ...x, ...c } : x)));
  const mudarSub = (i: number, k: number, s: Partial<Sub>) => mudar(i, { subtemas: lista[i]!.subtemas.map((x, j) => (j === k ? { ...x, ...s } : x)) });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    // Chave das novas (vazia) sai do nome em português; as que já existiam não mudam (as matérias guardam a chave).
    const usadas = lista!.map((c) => c.chave).filter(Boolean);
    const pronta = lista!.map((c) => {
      const chave = c.chave || chaveNova(c.nomes.pt, usadas);
      usadas.push(chave);
      const subs = c.subtemas.map((s) => s.chave).filter(Boolean);
      return {
        ...c,
        chave,
        subtemas: c.subtemas.map((s) => {
          const k = s.chave || chaveNova(s.nomes.pt, subs);
          subs.push(k);
          return { ...s, chave: k };
        }),
      };
    });
    setSalvando(true);
    try {
      await api("/admin/config/categorias", { method: "PUT", json: { lista: pronta } });
      setLista(pronta);
      esquecerDadosSite();
      avisar(t.categoriasSalvas);
    } catch (err) {
      const n = err instanceof ApiError ? Number(err.campos.emUso) : 0;
      avisar(n ? t.categoriaEmUso(n) : msgErro(err), { erro: true });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="grid max-w-5xl gap-5">
      <Cabeca titulo={t.categorias} />
      <p className="max-w-3xl text-sm text-terra/75">{t.categoriasDica}</p>
      {lista.map((c, i) => (
        <section key={c.chave || `nova-${i}`} className="cartao-painel grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <EtiquetaTema cor={COR_TEMA[c.cor]} nome={c.nomes.pt || t.categoria} />
            <button type="button" className="btn btn-ghost !min-h-9 text-sm text-[#b3402e]" onClick={() => setLista(lista.filter((_, j) => j !== i))}>
              {t.excluir}
            </button>
          </div>
          <CamposNomes rotulo={t.categoria} nomes={c.nomes} onChange={(nomes) => mudar(i, { nomes })} />
          <fieldset className="flex flex-wrap items-center gap-3 text-sm">
            <legend className="mb-2 font-semibold text-terra-escura">{t.corEtiqueta}</legend>
            {CORES.map((cor) => (
              <label key={cor} className="flex cursor-pointer items-center gap-2">
                <input type="radio" className="accent-[var(--color-mar)]" name={`cor-${i}`} checked={c.cor === cor} onChange={() => mudar(i, { cor })} />
                <EtiquetaTema cor={COR_TEMA[cor]} nome={c.nomes.pt || t.categoria} />
              </label>
            ))}
          </fieldset>
          <details className="group">
            <summary className="cursor-pointer text-sm font-semibold text-terra-escura">
              {t.subcategorias} ({c.subtemas.length})
            </summary>
            <div className="mt-3 grid gap-3">
              {c.subtemas.map((s, k) => (
                <div key={s.chave || `nova-${k}`} className="grid items-center gap-2 sm:grid-cols-[1fr_auto]">
                  <CamposNomes rotulo={t.subtema} nomes={s.nomes} onChange={(nomes) => mudarSub(i, k, { nomes })} />
                  <button
                    type="button"
                    className="btn btn-ghost !min-h-9 text-sm text-[#b3402e]"
                    aria-label={`${t.excluir}: ${s.nomes.pt}`}
                    onClick={() => mudar(i, { subtemas: c.subtemas.filter((_, j) => j !== k) })}
                  >
                    {t.excluir}
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost w-fit text-sm" onClick={() => mudar(i, { subtemas: [...c.subtemas, { chave: "", nomes: { ...VAZIO } }] })}>
                + {t.novaSubcategoria}
              </button>
            </div>
          </details>
        </section>
      ))}
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-ghost" onClick={() => setLista([...lista, { chave: "", nomes: { ...VAZIO }, cor: "creme", subtemas: [] }])}>
          + {t.novaCategoria}
        </button>
        <button className="btn" disabled={salvando}>
          {salvando ? t.salvando : t.salvar}
        </button>
      </div>
    </form>
  );
}
