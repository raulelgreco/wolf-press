import { useEffect, useState, type FormEvent } from "react";
import { api, type SiteData, type SiteSeo } from "../../api";
import { CaixaSeo, Campo, CampoImagem, EditorTexto, Historico, msgErro, useAviso, useRascunho } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

// ---------- páginas fixas ----------
export type ChavePagina = "site" | "sobre" | "contato" | "privacidade" | "atuacao";
export function Pagina({ chave }: { chave: ChavePagina }) {
  const [dados, setDados] = useState<SiteData | null>(null);
  useEffect(() => void api<SiteData>("/site").then(setDados), []);
  return dados ? <FormPagina chave={chave} inicial={dados} /> : null;
}

export function FormPagina({ chave, inicial }: { chave: ChavePagina; inicial: SiteData }) {
  const { t } = useT();
  const avisar = useAviso();
  const [dados, setDados] = useState<SiteData>(inicial);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const rascunho = useRascunho(`page:${chave}`, dados[chave], (v) => setDados((d) => ({ ...d, [chave]: v })));

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setCampos({});
    try {
      await api(`/admin/pages/${chave}`, { method: "PUT", json: dados[chave] });
      rascunho.limpar();
      avisar(t.salvo);
    } catch (err) {
      avisar(msgErro(err), { erro: true });
      if (err instanceof Error && "campos" in err) setCampos((err as { campos: Record<string, string> }).campos);
    }
  }
  const set = (k: string, v: unknown) => setDados((d) => ({ ...d, [chave]: { ...d[chave], [k]: v } }));

  return (
    <form onSubmit={salvar} className="grid max-w-4xl gap-5">
      {rascunho.aviso}
      {chave === "site" && (
        <>
          <Cabeca titulo={t.geral} />
          <Campo label={t.nomeSite} erro={campos.name}>
            <input className="campo" required value={dados.site.name} onChange={(e) => set("name", e.target.value)} />
          </Campo>
          <Campo label={t.fraseCurta} erro={campos.tagline}>
            <input className="campo" value={dados.site.tagline} onChange={(e) => set("tagline", e.target.value)} />
          </Campo>
          <Campo label={t.apresentacaoInicial} erro={campos.intro}>
            <textarea className="campo" rows={3} value={dados.site.intro} onChange={(e) => set("intro", e.target.value)} />
          </Campo>
          <Campo label={t.emailPublico} erro={campos.email}>
            <input className="campo" type="email" value={dados.site.email} onChange={(e) => set("email", e.target.value)} />
          </Campo>
          <Campo label={t.telefonePublico} erro={campos.telefone}>
            <input className="campo" type="tel" value={dados.site.telefone ?? ""} onChange={(e) => set("telefone", e.target.value)} />
          </Campo>
          <Campo label={t.whatsappPublico} erro={campos.whatsapp}>
            <input className="campo" type="tel" value={dados.site.whatsapp ?? ""} onChange={(e) => set("whatsapp", e.target.value)} />
          </Campo>
          <Campo label={t.horarioPublico} erro={campos.horario}>
            <textarea className="campo" rows={4} value={dados.site.horario ?? ""} onChange={(e) => set("horario", e.target.value)} />
          </Campo>
          <fieldset className="grid gap-3">
            <legend className="mb-2 text-[0.8rem] font-medium text-terra/80">{t.redesLinks}</legend>
            {dados.site.links.map((l, i) => (
              <div key={i} className="grid grid-cols-[10rem_1fr_auto] gap-2">
                <input
                  className="campo"
                  placeholder={t.nome}
                  aria-label={t.nomeLink}
                  value={l.label}
                  onChange={(e) => set("links", dados.site.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                />
                <input
                  className="campo"
                  placeholder="https://"
                  aria-label={t.enderecoLink}
                  type="url"
                  value={l.url}
                  onChange={(e) => set("links", dados.site.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                />
                <button type="button" className="btn btn-ghost" aria-label={`${t.remover} ${l.label || "link"}`} onClick={() => set("links", dados.site.links.filter((_, j) => j !== i))}>
                  {t.remover}
                </button>
              </div>
            ))}
            {Object.keys(campos).some((k) => k.startsWith("links")) && <p className="text-xs text-[#b3402e]">{t.confiraLinks}</p>}
            <button type="button" className="btn btn-ghost w-fit" onClick={() => set("links", [...dados.site.links, { label: "", url: "" }])}>
              {t.adicionarLink}
            </button>
          </fieldset>
          <SeoDoSite value={dados.site.seo} onChange={(v) => set("seo", v)} campos={campos} />
        </>
      )}
      {chave === "sobre" && (
        <>
          <Cabeca titulo={t.sobre} />
          <Campo label={t.tituloPagina} erro={campos.title}>
            <input className="campo" required value={dados.sobre.title} onChange={(e) => set("title", e.target.value)} />
          </Campo>
          <Campo label={t.fraseAberturaDestaque} erro={campos.lead}>
            <textarea className="campo" rows={3} value={dados.sobre.lead} onChange={(e) => set("lead", e.target.value)} />
          </Campo>
          <CampoImagem label={t.suaFoto} value={dados.sobre.photo} onChange={(v) => set("photo", v)} />
          <EditorTexto label={t.texto} value={dados.sobre.body} onChange={(v) => set("body", v)} linhas={20} />
          <CaixaSeo value={dados.sobre.seo} onChange={(v) => set("seo", v)} base={{ title: dados.sobre.title, description: dados.sobre.lead || dados.sobre.body, caminho: "/sobre", body: dados.sobre.body, image: dados.sobre.photo }} />
        </>
      )}
      {chave === "atuacao" && (
        <>
          <Cabeca titulo={t.textoAtuacao} />
          <p className="text-sm text-terra/80">{t.textoAtuacaoDica}</p>
          <Campo label={t.tituloPagina} erro={campos.title}>
            <input className="campo" required value={dados.atuacao.title} onChange={(e) => set("title", e.target.value)} />
          </Campo>
          <Campo label={t.fraseAbertura} erro={campos.lead}>
            <textarea className="campo" rows={2} value={dados.atuacao.lead} onChange={(e) => set("lead", e.target.value)} />
          </Campo>
          <EditorTexto label={t.apresentacaoAntes} value={dados.atuacao.body} onChange={(v) => set("body", v)} linhas={10} />
          <EditorTexto label={t.textoDepois} value={dados.atuacao.fim} onChange={(v) => set("fim", v)} linhas={8} />
          <CaixaSeo value={dados.atuacao.seo} onChange={(v) => set("seo", v)} base={{ title: dados.atuacao.title, description: dados.atuacao.lead || dados.atuacao.body, caminho: "/atuacao", body: dados.atuacao.body, image: null }} />
        </>
      )}
      {chave === "privacidade" && (
        <>
          <Cabeca titulo={t.privacidade} />
          <p className="text-sm text-terra/80">{t.privacidadeDica}</p>
          <Campo label={t.tituloPagina} erro={campos.title}>
            <input className="campo" required value={dados.privacidade.title} onChange={(e) => set("title", e.target.value)} />
          </Campo>
          <EditorTexto label={t.texto} value={dados.privacidade.body} onChange={(v) => set("body", v)} linhas={22} />
          <CaixaSeo value={dados.privacidade.seo} onChange={(v) => set("seo", v)} base={{ title: dados.privacidade.title, description: dados.privacidade.body, caminho: "/privacidade", body: dados.privacidade.body, image: null }} />
        </>
      )}
      {chave === "contato" && (
        <>
          <Cabeca titulo={t.contato} />
          <Campo label={t.tituloPagina} erro={campos.title}>
            <input className="campo" required value={dados.contato.title} onChange={(e) => set("title", e.target.value)} />
          </Campo>
          <EditorTexto label={t.textoFormulario} value={dados.contato.body} onChange={(v) => set("body", v)} linhas={6} />
          <p className="text-sm text-terra/80">{t.contatoDica}</p>
          <CaixaSeo value={dados.contato.seo} onChange={(v) => set("seo", v)} base={{ title: dados.contato.title, description: dados.contato.body, caminho: "/contato", body: "", image: null }} />
        </>
      )}
      <Historico kind="page" refId={chave} onRestaurar={(d) => setDados((x) => ({ ...x, [chave]: { ...x[chave], ...d } }))} />
      <span className="flex flex-wrap items-center gap-3">
        <button className="btn w-fit">{t.salvar}</button>
        <span className="text-xs text-terra/70">{rascunho.estado}</span>
      </span>
    </form>
  );
}

// ---------- SEO geral do site ----------
export const SECOES_SEO = ["inicio", "noticias", "artigos", "atuacao", "palestras", "projetos"] as const;

export function SeoDoSite({ value, onChange, campos }: { value: SiteSeo | undefined; onChange: (v: SiteSeo) => void; campos: Record<string, string> }) {
  const { t } = useT();
  const nomes = { inicio: t.paginaInicial, noticias: t.reflexoes, artigos: t.itArtigoTitulo, atuacao: t.itAtuacaoTitulo, palestras: t.itPalestraTitulo, projetos: t.itProjetoTitulo };
  const v: SiteSeo = { image: null, google: "", bing: "", secoes: {}, ...(value ?? {}) };
  const set = <K extends keyof SiteSeo>(k: K, x: SiteSeo[K]) => onChange({ ...v, [k]: x });
  return (
    <fieldset className="grid gap-5 cartao-painel">
      <legend className="px-1 font-semibold text-terra-escura">{t.seoDoSite}</legend>
      <p className="text-sm text-terra/80">
        {t.seoSiteDica1}
        <a className="link" href="/sitemap.xml" target="_blank" rel="noreferrer">
          sitemap.xml
        </a>
        {t.seoSiteDica2}
        <a className="link" href="/robots.txt" target="_blank" rel="noreferrer">
          robots.txt
        </a>
        {t.seoSiteDica3}
      </p>
      <CampoImagem label={t.imagemPadrao} value={v.image} onChange={(x) => set("image", x)} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Campo label={t.codigoGoogle} erro={campos["seo.google"]} dica={t.codigoGoogleDica}>
          <input className="campo font-mono text-sm" value={v.google} onChange={(e) => set("google", e.target.value.trim())} />
        </Campo>
        <Campo label={t.codigoBing} erro={campos["seo.bing"]} dica={t.codigoBingDica}>
          <input className="campo font-mono text-sm" value={v.bing} onChange={(e) => set("bing", e.target.value.trim())} />
        </Campo>
      </div>
      <div className="grid gap-4">
        <p className="text-[0.8rem] font-medium text-terra/80">{t.descSecoes}</p>
        {SECOES_SEO.map((k) => (
          <div key={k} className="grid gap-1.5">
            <Campo label={nomes[k]} erro={campos[`seo.secoes.${k}`]}>
              <textarea className="campo" rows={2} maxLength={300} value={v.secoes[k] ?? ""} onChange={(e) => set("secoes", { ...v.secoes, [k]: e.target.value })} />
            </Campo>
            <span className="text-xs text-terra/70">{(v.secoes[k] ?? "").length} / 160</span>
          </div>
        ))}
      </div>
    </fieldset>
  );
}
