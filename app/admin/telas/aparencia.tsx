import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { EXT } from "../../extensoes";
import { api, mediaUrl, type Config } from "../../api";
import logoAgenzia from "../../assets/agenzia-italia.svg?url";
import { Campo, CampoImagem, msgErro, useAviso } from "../../components/admin-ui";
import { familiaCss, FONTES, fontFaces, type FonteInstalada } from "../../fontes";
import { BuscarFonteGoogle } from "./fontes-google";
import { paresFracos } from "../contraste";
import { useT } from "../idioma";
import type { Textos } from "../textos";
import { Cabeca } from "../ui";

type Aparencia = Config["aparencia"];
type Cor = keyof Aparencia["cores"];
export const CORES: Cor[] = ["papel", "creme", "terra", "terraEscura", "mar", "marEscuro", "lima", "limaClara"];
const VAR: Record<Cor, string> = {
  papel: "--color-papel",
  creme: "--color-creme",
  terra: "--color-terra",
  terraEscura: "--color-terra-escura",
  mar: "--color-mar",
  marEscuro: "--color-mar-escuro",
  lima: "--color-lima",
  limaClara: "--color-lima-clara",
};
export const nomeCor = (t: Textos, c: Cor) =>
  ({ papel: t.corPapel, creme: t.corCreme, terra: t.corTerra, terraEscura: t.corTerraEscura, mar: t.corMar, marEscuro: t.corMarEscuro, lima: t.corLima, limaClara: t.corLimaClara })[c];
const HEX = /^#[0-9a-f]{6}$/i;

/** Aparência → Personalizar: cores e fontes do site, com amostra ao vivo e aviso de contraste. */
export function Aparencia() {
  const { t, numero } = useT();
  const avisar = useAviso();
  const [original, setOriginal] = useState<Aparencia | null>(null);
  const [a, setA] = useState<Aparencia | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [instaladas, setInstaladas] = useState<FonteInstalada[]>([]);
  useEffect(() => {
    void api<Config>("/admin/config").then((c) => {
      setOriginal(c.aparencia);
      setA(c.aparencia);
    });
    void api<FonteInstalada[]>("/admin/fontes").then(setInstaladas);
  }, []);
  if (!a || !original) return null;

  const validas = CORES.every((c) => HEX.test(a.cores[c]));
  const fracos = validas ? paresFracos(a.cores) : [];
  const setCor = (c: Cor, v: string) => setA({ ...a, cores: { ...a.cores, [c]: v } });
  const setFonte = <K extends keyof Aparencia["fontes"]>(k: K, v: Aparencia["fontes"][K]) => setA({ ...a, fontes: { ...a.fontes, [k]: v } });
  // A amostra usa as mesmas variáveis do site, só dentro dela.
  const estilo = Object.fromEntries([
    ...CORES.filter((c) => HEX.test(a.cores[c])).map((c) => [VAR[c], a.cores[c]]),
    ["--font-display", familiaCss(a.fontes.titulos, instaladas)],
    ["--font-texto", familiaCss(a.fontes.texto, instaladas)],
  ]) as CSSProperties;

  async function salvar() {
    setSalvando(true);
    try {
      await api("/admin/config/aparencia", { method: "PUT", json: a });
      setOriginal(a);
      avisar(t.aparenciaSalva, { acao: { rotulo: t.verSiteCurto, fazer: () => void open("/", "_blank") } });
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="grid max-w-6xl gap-6">
      <Cabeca titulo={t.personalizar} />
      <style>{fontFaces(instaladas)}</style>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid gap-6">
          <Secao titulo={t.cores}>
            <div className="grid gap-4 sm:grid-cols-2">
              {CORES.map((c) => (
                <Campo key={c} label={nomeCor(t, c)} erro={HEX.test(a.cores[c]) ? undefined : t.corInvalida}>
                  <span className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label={nomeCor(t, c)}
                      className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-linha bg-transparent p-1"
                      value={HEX.test(a.cores[c]) ? a.cores[c] : "#000000"}
                      onChange={(e) => setCor(c, e.target.value)}
                    />
                    <input className="campo font-mono" maxLength={7} value={a.cores[c]} onChange={(e) => setCor(c, e.target.value.trim())} />
                  </span>
                </Campo>
              ))}
            </div>
            {fracos.length > 0 && (
              <ul role="status" className="mt-4 grid gap-1.5 rounded-xl bg-[#f3c7bd]/60 p-4 text-sm text-terra-escura">
                {fracos.map((f) => (
                  <li key={f.par.join("/")}>{t.contrasteFraco(nomeCor(t, f.par[0]), nomeCor(t, f.par[1]), numero(Math.round(f.razao * 10) / 10))}</li>
                ))}
              </ul>
            )}
          </Secao>
          <Secao titulo={t.identidade}>
            <div className="grid gap-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo label={t.simboloAntesNome} dica={t.simboloDica}>
                  <input className="campo w-24 text-center text-xl" maxLength={3} value={a.logo.simbolo} onChange={(e) => setA({ ...a, logo: { ...a.logo, simbolo: e.target.value } })} />
                </Campo>
                <CampoImagem label={t.logotipoImagem} value={a.logo.imagem} onChange={(v) => setA({ ...a, logo: { ...a.logo, imagem: v } })} />
              </div>
              <Escolha rotulo={t.emblema} dica={t.emblemaDica} valor={a.emblema} onChange={(v) => setA({ ...a, emblema: v })} />
              <Escolha rotulo={t.mascote} dica={t.mascoteDica} valor={a.mascote} onChange={(v) => setA({ ...a, mascote: v })} />
              <CampoImagem label={t.iconeAba} value={a.icone} onChange={(v) => setA({ ...a, icone: v })} />
              <fieldset className="grid gap-2">
                <legend className="mb-1 text-sm font-medium text-terra-escura">{t.marcaPainel}</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {(
                    [
                      ["sistema", t.marcaPainelSistema],
                      ["site", t.marcaPainelSite],
                    ] as const
                  ).map(([op, nome]) => (
                    <label key={op} className="flex items-center gap-2">
                      <input type="radio" name="marca-painel" className="size-4 accent-[var(--color-mar)]" checked={(a.painel ?? "sistema") === op} onChange={() => setA({ ...a, painel: op })} />
                      {nome}
                    </label>
                  ))}
                </div>
                <p className="text-xs text-terra/75">{t.marcaPainelDica}</p>
              </fieldset>
            </div>
          </Secao>
          <Secao titulo={t.fundo}>
            <div className="grid gap-4">
              <p className="-mt-2 text-xs text-terra/75">{t.fundoDica}</p>
              <CampoImagem label={t.fundoImagem} value={a.fundo.imagem} onChange={(v) => setA({ ...a, fundo: { ...a.fundo, imagem: v } })} />
              {a.fundo.imagem && (
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                  {(
                    [
                      ["cobrir", t.fundoCobrir],
                      ["repetir", t.fundoRepetir],
                    ] as const
                  ).map(([op, nome]) => (
                    <label key={op} className="flex items-center gap-2">
                      <input type="radio" name="fundo-modo" className="size-4 accent-[var(--color-mar)]" checked={a.fundo.modo === op} onChange={() => setA({ ...a, fundo: { ...a.fundo, modo: op } })} />
                      {nome}
                    </label>
                  ))}
                </div>
              )}
            </div>
          </Secao>
          <Secao titulo={t.fontes}>
            <div className="grid gap-4 sm:grid-cols-3">
              <SeletorFonte rotulo={t.fonteTitulos} grupo="titulos" valor={a.fontes.titulos} onChange={(v) => setFonte("titulos", v)} instaladas={instaladas} onInstalada={(f) => setInstaladas((l) => [...l.filter((x) => x.id !== f.id), f])} />
              <SeletorFonte rotulo={t.fonteTexto} grupo="texto" valor={a.fontes.texto} onChange={(v) => setFonte("texto", v)} instaladas={instaladas} onInstalada={(f) => setInstaladas((l) => [...l.filter((x) => x.id !== f.id), f])} />
              <SeletorFonte rotulo={t.fonteMarca} grupo="marca" valor={a.fontes.marca} onChange={(v) => setFonte("marca", v)} instaladas={instaladas} onInstalada={(f) => setInstaladas((l) => [...l.filter((x) => x.id !== f.id), f])} />
            </div>
          </Secao>
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-6">
          <div style={estilo} className="overflow-hidden rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
            <p className="bg-terra-escura px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-lima">{t.amostra}</p>
            <div className="grid gap-3 bg-papel p-5">
              <span className="w-fit rounded-full bg-terra-escura px-2.5 py-0.5 text-[0.72rem] font-bold uppercase tracking-[0.06em] text-lima">{t.amostraEtiqueta}</span>
              <p className="font-[family-name:var(--font-display)] text-2xl font-bold leading-tight text-terra-escura">{t.amostraTitulo}</p>
              <p className="font-[family-name:var(--font-texto)] text-terra">{t.amostraTexto}</p>
              <div className="rounded-xl bg-creme p-3 text-sm text-terra-escura">{t.amostraCartao}</div>
              <span className="flex flex-wrap gap-2">
                <span className="rounded-full bg-terra-escura px-4 py-2 text-sm font-semibold text-papel">{t.amostraBotao}</span>
                <span className="rounded-full bg-lima px-4 py-2 text-sm font-semibold text-terra-escura">{t.amostraBotao}</span>
              </span>
              <a className="w-fit font-medium text-mar-escuro underline">{t.amostraLink}</a>
            </div>
            <p className="bg-terra px-5 py-3 text-sm text-creme">{t.amostraRodape}</p>
          </div>
          <button className="btn w-full" disabled={salvando || !validas} onClick={() => void salvar()}>
            {salvando ? t.salvando : t.salvar}
          </button>
          <button type="button" className="btn btn-ghost w-full" disabled={JSON.stringify(a) === JSON.stringify(original)} onClick={() => setA(original)}>
            {t.desfazerMudancas}
          </button>
        </aside>
      </div>
    </div>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="cartao-painel">
      <h2 className="mb-4 font-semibold text-terra-escura">{titulo}</h2>
      {children}
    </section>
  );
}

/** Lobo (o desenho da extensão do site, só se houver), imagem da Mídia ou nada. "Imagem" sem imagem escolhida vale como nada. */
function Escolha({ rotulo, dica, valor, onChange }: { rotulo: string; dica: string; valor: string; onChange: (v: string) => void }) {
  const { t } = useT();
  const [tipo, setTipo] = useState<"lobo" | "imagem" | "nenhum">(valor === "lobo" || valor === "nenhum" ? valor : "imagem");
  const imagem = valor === "lobo" || valor === "nenhum" ? null : valor;
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-medium text-terra-escura">{rotulo}</legend>
      <p className="-mt-1 text-xs text-terra/75">{dica}</p>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {(EXT.Lobo || valor === "lobo" ? (["lobo", "imagem", "nenhum"] as const) : (["imagem", "nenhum"] as const)).map((op) => (
          <label key={op} className="flex items-center gap-2">
            <input
              type="radio"
              className="size-4 accent-[var(--color-mar)]"
              checked={tipo === op}
              onChange={() => {
                setTipo(op);
                onChange(op === "imagem" ? (imagem ?? "nenhum") : op);
              }}
            />
            {op === "lobo" ? t.opcaoLobo : op === "imagem" ? t.opcaoImagem : t.opcaoNenhum}
          </label>
        ))}
      </div>
      {tipo === "imagem" && <CampoImagem label={t.opcaoImagem} value={imagem} onChange={(v) => onChange(v ?? "nenhum")} />}
    </fieldset>
  );
}

function SeletorFonte({
  rotulo,
  grupo,
  valor,
  onChange,
  instaladas,
  onInstalada,
}: {
  rotulo: string;
  grupo: keyof typeof FONTES;
  valor: string;
  onChange: (v: string) => void;
  instaladas: FonteInstalada[];
  onInstalada: (f: FonteInstalada) => void;
}) {
  const { t } = useT();
  const [buscando, setBuscando] = useState(false);
  const opcoes = FONTES[grupo] as Record<string, string>;
  const nome = (k: string) => (k === "sistema" ? t.fonteSistema : k === "georgia" ? "Georgia" : k[0]!.toUpperCase() + k.slice(1));
  return (
    <Campo label={rotulo}>
      <span className="grid gap-2">
        <select className="campo" style={{ fontFamily: familiaCss(valor, instaladas) }} value={valor} onChange={(e) => onChange(e.target.value)}>
          {Object.keys(opcoes).map((k) => (
            <option key={k} value={k} style={{ fontFamily: opcoes[k] }}>
              {nome(k)}
            </option>
          ))}
          {instaladas.length > 0 && (
            <optgroup label={t.fontesDoGoogle}>
              {instaladas.map((f) => (
                <option key={f.id} value={`g:${f.id}`} style={{ fontFamily: familiaCss(`g:${f.id}`, instaladas) }}>
                  {f.familia}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <button type="button" className="w-fit text-sm font-medium text-mar-escuro underline" onClick={() => setBuscando(true)}>
          {t.buscarGoogle}
        </button>
      </span>
      {buscando && (
        <BuscarFonteGoogle
          onFechar={() => setBuscando(false)}
          onInstalada={(f) => {
            onInstalada(f);
            onChange(`g:${f.id}`);
          }}
        />
      )}
    </Campo>
  );
}

/** Aparência → Rodapé: o crédito "Desenvolvido por", com prévia no fundo escuro do rodapé. */
export function RodapeTela() {
  const { t } = useT();
  const avisar = useAviso();
  const [r, setR] = useState<Config["rodape"] | null>(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => void api<Config>("/admin/config").then((c) => setR(c.rodape)), []);
  if (!r) return null;
  const c = r.credito;
  const set = (m: Partial<typeof c>) => setR({ credito: { ...c, ...m } });
  const tipoLogo = c.logo === "agenzia" ? "agenzia" : c.logo ? "imagem" : "texto";

  async function salvar() {
    setSalvando(true);
    try {
      await api("/admin/config/rodape", { method: "PUT", json: r });
      avisar(t.rodapeSalvo, { acao: { rotulo: t.verSiteCurto, fazer: () => void open("/", "_blank") } });
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <Cabeca titulo={t.rodape} />
      <Secao titulo={t.creditoRodape}>
        <div className="grid gap-4">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="size-4 accent-[var(--color-mar)]" checked={c.ligado} onChange={(e) => set({ ligado: e.target.checked })} />
            {t.mostrarCredito}
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label={t.nomeCredito}>
              <input className="campo" maxLength={80} value={c.nome} disabled={!c.ligado} onChange={(e) => set({ nome: e.target.value })} />
            </Campo>
            <Campo label={t.linkCredito} dica={t.linkCreditoDica}>
              <input className="campo" type="url" placeholder="https://" value={c.link} disabled={!c.ligado} onChange={(e) => set({ link: e.target.value.trim() })} />
            </Campo>
          </div>
          <fieldset className="grid gap-3" disabled={!c.ligado}>
            <legend className="mb-1 text-sm font-medium text-terra-escura">{t.logoCredito}</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {(
                [
                  ["agenzia", t.logoAgencia],
                  ["imagem", t.opcaoImagem],
                  ["texto", t.soONome],
                ] as const
              ).map(([op, nome]) => (
                <label key={op} className="flex items-center gap-2">
                  <input
                    type="radio"
                    className="size-4 accent-[var(--color-mar)]"
                    checked={tipoLogo === op}
                    onChange={() => set({ logo: op === "agenzia" ? "agenzia" : op === "texto" ? null : c.logo && c.logo !== "agenzia" ? c.logo : null })}
                  />
                  {nome}
                </label>
              ))}
            </div>
          </fieldset>
          {c.ligado && tipoLogo !== "agenzia" && <CampoImagem label={t.opcaoImagem} value={c.logo === "agenzia" ? null : c.logo} onChange={(v) => set({ logo: v })} />}
        </div>
      </Secao>
      <div className="rounded-2xl bg-terra px-6 py-5 text-sm text-creme/75">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-lima">{t.amostra}</p>
        {c.ligado && c.nome ? (
          <span className="flex items-center gap-2.5">
            {t.desenvolvidoPorAmostra}
            {c.logo === "agenzia" ? <img src={logoAgenzia} alt={c.nome} className="h-5 w-auto" /> : c.logo ? <img src={mediaUrl(c.logo)} alt={c.nome} className="h-5 w-auto" /> : <span className="font-semibold text-creme">{c.nome}</span>}
          </span>
        ) : (
          <span className="italic">{t.creditoDesligado}</span>
        )}
      </div>
      <button className="btn w-fit" disabled={salvando} onClick={() => void salvar()}>
        {salvando ? t.salvando : t.salvar}
      </button>
    </div>
  );
}
