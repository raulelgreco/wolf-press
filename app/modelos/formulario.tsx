import { useState, type FormEvent } from "react";
import { api, ApiError, type Item, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";
import { linhasDoPlano } from "../tipos";

type Estado = "pronto" | "enviando" | "enviado";

/** Formulário próprio: um campo por item da página; as respostas chegam em Mensagens. */
export default function Formulario({ pagina, itens }: PropsModelo) {
  const { t } = useT();
  const [estado, setEstado] = useState<Estado>("pronto");
  const [erro, setErro] = useState("");
  const [campos, setCampos] = useState<Record<string, string>>({});

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const website = String(f.get("website") ?? "");
    f.delete("website");
    setEstado("enviando");
    setErro("");
    setCampos({});
    try {
      await api(`/formularios/${encodeURIComponent(pagina.slug)}`, { method: "POST", json: { campos: Object.fromEntries([...f].map(([k, v]) => [k, String(v)])), website } });
      setEstado("enviado");
      form.reset();
    } catch (err) {
      setEstado("pronto");
      setErro(err instanceof ApiError && err.status === 429 ? t.muitas : t.formularioErro);
      if (err instanceof ApiError) setCampos(err.campos as Record<string, string>);
    }
  }

  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      <div className="container-site pb-16">
        {pagina.body && <Markdown source={pagina.body} className="prosa max-w-2xl pb-8" />}
        {itens.length === 0 ? (
          <Vazio>{t.semItens}</Vazio>
        ) : estado === "enviado" ? (
          <p role="status" className="surgir max-w-2xl rounded-[1.5rem] bg-lima/40 p-6 text-lg font-semibold text-terra-escura">
            {t.formularioEnviado}
          </p>
        ) : (
          <form onSubmit={enviar} noValidate={false} className="relative grid max-w-2xl gap-5">
            {itens.map((it) => (
              <CampoDoForm key={it.id} it={it} erro={campos[it.id]} />
            ))}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
            <button type="submit" className="btn btn-lima w-fit" disabled={estado === "enviando"}>
              {estado === "enviando" ? t.enviando : t.enviarFormulario}
            </button>
            {erro && (
              <p role="alert" className="surgir text-[#b3402e]">
                {erro}
              </p>
            )}
          </form>
        )}
      </div>
    </>
  );
}

function CampoDoForm({ it, erro }: { it: Item; erro?: string }) {
  const { t } = useT();
  const obrigatorio = !!it.extra.obrigatorio;
  // Código de erro do servidor (worker/formulario.ts) → frase no idioma da página.
  const ERRO: Record<string, string> = { obrigatorio: t.erroCampoObrigatorio, longo: t.erroCampoLongo, email: t.erroCampoEmail, telefone: t.erroCampoTelefone, opcao: t.erroCampoOpcao };
  const idErro = `erro-${it.id}`;
  const comum = { name: it.id, required: obrigatorio, "aria-invalid": erro ? true : undefined, "aria-describedby": erro ? idErro : undefined, className: "campo" };
  return (
    <label className="grid gap-2">
      <span className="text-sm font-medium text-terra/80">
        {it.title}
        {obrigatorio && <span className="text-terra/90"> ({t.campoObrigatorio})</span>}
      </span>
      {it.tipo === "paragrafo" ? (
        <textarea {...comum} rows={6} maxLength={5000} />
      ) : it.tipo === "opcoes" ? (
        <select {...comum} defaultValue="">
          <option value="" disabled={obrigatorio}>
            {t.escolha}
          </option>
          {linhasDoPlano(it.body).map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      ) : (
        <input {...comum} type={it.tipo === "email" ? "email" : it.tipo === "telefone" ? "tel" : "text"} maxLength={it.tipo === "telefone" ? 40 : 200} autoComplete={it.tipo === "email" ? "email" : it.tipo === "telefone" ? "tel" : undefined} />
      )}
      {erro && (
        <span id={idErro} className="text-sm text-[#b3402e]">
          {ERRO[erro] ?? t.formularioErro}
        </span>
      )}
    </label>
  );
}
