import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { api, ApiError, tituloSite } from "../api";
import { Markdown } from "../markdown";
import { Reveal } from "../components/reveal";
import { DICT, isLang, useT } from "../i18n";
import { Titulo } from "../components/titulo";
import { Mascote } from "../components/marca";
import { Redes } from "../components/redes";
import { useSite } from "./publico";

export const meta = ({ params, matches }: { params: { lang?: string } } & { matches: readonly unknown[] }) => [{ title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].contato, matches) }];

type Estado = "pronto" | "enviando" | "enviado";
export default function Contato() {
  const { contato, site } = useSite();
  const { t, to } = useT();
  const ROTULO: Record<Estado, string> = { pronto: t.enviar, enviando: t.enviando, enviado: t.enviado };
  // As mensagens de campo do servidor são em português: aqui viram a frase do idioma da página.
  const ERRO_CAMPO: Record<string, string> = { name: t.erroNome, email: t.erroEmail, body: t.erroMensagem, subject: t.erroAssunto };
  const [estado, setEstado] = useState<Estado>("pronto");
  const [erro, setErro] = useState("");
  const [campos, setCampos] = useState<Record<string, string>>({});
  // Quem vem do botão "Solicitar palestra" já chega com o assunto marcado.
  const [busca] = useSearchParams();
  const inicial = busca.get("assunto");

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setEstado("enviando");
    setErro("");
    setCampos({});
    try {
      await api("/contact", { method: "POST", json: Object.fromEntries(f) });
      setEstado("enviado");
      form.reset();
      setTimeout(() => setEstado("pronto"), 4000);
    } catch (err) {
      setEstado("pronto");
      setErro(err instanceof ApiError && err.status === 429 ? t.muitas : t.erroEnvio);
      if (err instanceof ApiError)
        setCampos(Object.fromEntries(Object.keys(err.campos).map((k) => [k, ERRO_CAMPO[k] ?? t.erroEnvio])));
    }
  }

  const campo = (name: string, label: string, el: "input" | "textarea", props: Record<string, unknown> = {}) => {
    const Tag = el;
    return (
      <label className="grid gap-2">
        <span className="text-sm font-medium text-terra/80">{label}</span>
        <Tag name={name} required aria-invalid={campos[name] ? true : undefined} className="campo" {...props} />
        {campos[name] && <span className="text-sm text-[#b3402e]">{campos[name]}</span>}
      </label>
    );
  };

  return (
    <>
    <Titulo texto={t.contatoTexto}>{contato.title}</Titulo>
    <div className="container-site grid gap-14 lg:grid-cols-12 lg:gap-16">
      <div className="lg:col-span-5">
        <Mascote size={150} pose="acena" className="surgir mb-6" />
        <div className="surgir" style={{ ["--d" as string]: "200ms" }}>
          <Markdown source={contato.body} className="prosa" />
          {site.email && (
            <a href={`mailto:${site.email}`} className="link mt-8 inline-block text-xl text-mar-escuro">
              {site.email}
            </a>
          )}
          <Redes links={site.links} modo="botao" className="mt-8 gap-3" />
        </div>
      </div>

      <Reveal as="form" onSubmit={enviar} className="grid content-start gap-5 rounded-[2rem] bg-creme/70 p-6 lg:col-span-7 shadow-[inset_0_0_0_1px_var(--color-linha)] sm:p-9">
        {campo("name", t.seuNome, "input", { autoComplete: "name", minLength: 2, maxLength: 100 })}
        {campo("email", t.seuEmail, "input", { type: "email", autoComplete: "email", maxLength: 200 })}
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium text-terra/80">{t.assunto}</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(t.assuntos) as (keyof typeof t.assuntos)[]).map((k) => (
              <label key={k} className="assunto-chip">
                <input type="radio" name="subject" value={k} defaultChecked={k === inicial} required className="sr-only" />
                {t.assuntos[k]}
              </label>
            ))}
          </div>
          {campos.subject && <span className="text-sm text-[#b3402e]">{campos.subject}</span>}
        </fieldset>
        {campo("body", t.mensagem, "textarea", { rows: 6, minLength: 10, maxLength: 5000, className: "campo resize-y" })}
        {/* Armadilha para robôs: escondida de pessoas e de leitores de tela. */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px]" />
        <div>
          <button
            type="submit"
            disabled={estado !== "pronto"}
            className={`btn relative min-w-52 overflow-hidden ${estado === "enviado" ? "!bg-lima" : ""}`}
            aria-live="polite"
          >
            {/* Troca de rótulo com desfoque: o texto antigo some enquanto o novo chega. */}
            <span key={estado} className="rotulo-btn">
              {ROTULO[estado]}
            </span>
          </button>
          <p className="mt-4 text-sm text-terra/80">
            {t.avisoDados}{" "}
            <Link to={to("/privacidade")} viewTransition className="link text-mar-escuro">
              {t.privacidade}
            </Link>
          </p>
          {erro && (
            <p role="alert" className="surgir mt-4 text-[#b3402e]">
              {erro}
            </p>
          )}
        </div>
      </Reveal>
    </div>
    </>
  );
}
