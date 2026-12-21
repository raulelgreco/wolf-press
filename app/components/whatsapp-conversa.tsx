// Botão de WhatsApp em todas as páginas do site (não no painel): uma conversa curta na própria página
// (nome → assunto → mensagem; com chave de IA, o atendimento responde dúvidas) e no fim abre o WhatsApp
// da editora com a mensagem já montada, para a equipe responder sabendo o contexto.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router";
import { api } from "../api";
import { useT } from "../i18n";
import { Icone } from "./redes";

type Fala = { de: "pessoa" | "site"; texto: string };
type Estado = { passo: "nome" | "assunto" | "mensagem" | "conversa"; nome: string; assunto: string; falas: Fala[] };
const GUARDA = "wp-conversa";

/** wa.me exige só dígitos com o código do país; número brasileiro sem 55 ganha o 55. */
export function linkWhatsApp(numero: string, texto: string) {
  let n = numero.replace(/\D/g, "");
  if (n.length === 10 || n.length === 11) n = `55${n}`;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export function WhatsAppConversa({ numero, nomeSite }: { numero: string; nomeSite: string }) {
  const { t } = useT();
  const { pathname } = useLocation();
  const [aberto, setAberto] = useState(false);
  const [digitando, setDigitando] = useState(false);
  const [ia, setIa] = useState(false);
  const [entrada, setEntrada] = useState("");
  const inicio: Estado = { passo: "nome", nome: "", assunto: "", falas: [{ de: "site", texto: `Olá! Sou o atendimento da ${nomeSite}. Como posso chamar você?` }] };
  const [e, setE] = useState<Estado>(inicio);
  const fim = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const g = sessionStorage.getItem(GUARDA);
      if (g) setE(JSON.parse(g) as Estado);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(GUARDA, JSON.stringify(e));
    } catch {}
    fim.current?.scrollIntoView({ block: "end" });
  }, [e, digitando]);
  useEffect(() => {
    if (!aberto) return;
    api<{ ia: boolean }>("/assistente").then((r) => setIa(r.ia), () => setIa(false));
    campo.current?.focus();
    const esc = (ev: KeyboardEvent) => ev.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aberto]);

  if (!numero.replace(/\D/g, "") || pathname.startsWith("/admin")) return null;

  const responder = (texto: string, novo: Partial<Estado>, falasAntes: Fala[]) => {
    setDigitando(true);
    window.setTimeout(() => {
      setDigitando(false);
      setE((x) => ({ ...x, ...novo, falas: [...falasAntes, { de: "site", texto }] }));
    }, 650);
  };

  async function enviar(texto: string) {
    const limpo = texto.trim();
    if (!limpo || digitando) return;
    setEntrada("");
    const falas: Fala[] = [...e.falas, { de: "pessoa", texto: limpo }];
    setE((x) => ({ ...x, falas }));
    if (e.passo === "nome") {
      const nome = limpo.split(/\s+/).slice(0, 4).join(" ");
      return responder(`Prazer, ${nome.split(" ")[0]}! Sobre o que você quer falar?`, { passo: "assunto", nome }, falas);
    }
    if (e.passo === "assunto") return responder("Conte em poucas palavras como podemos ajudar.", { passo: "mensagem", assunto: limpo }, falas);
    if (!ia) return responder("Obrigado! Toque em “Continuar no WhatsApp”: sua mensagem já vai pronta para a nossa equipe.", { passo: "conversa" }, falas);
    setDigitando(true);
    try {
      const r = await api<{ texto: string }>("/assistente", { method: "POST", json: { falas: falas.slice(-20).map((f) => ({ ...f, texto: f.texto.slice(0, 1000) })) } });
      setE((x) => ({ ...x, passo: "conversa", falas: [...falas, { de: "site", texto: r.texto }] }));
    } catch {
      setE((x) => ({ ...x, passo: "conversa", falas: [...falas, { de: "site", texto: "Toque em “Continuar no WhatsApp” para falar com a nossa equipe." }] }));
    } finally {
      setDigitando(false);
    }
  }
  const submeter = (ev: FormEvent) => {
    ev.preventDefault();
    void enviar(entrada);
  };
  const doCliente = e.falas.filter((f) => f.de === "pessoa").slice(e.nome ? 1 : 0);
  const mensagem = [`Olá! Sou ${e.nome || "um visitante do site"}.`, e.assunto && `Assunto: ${e.assunto}`, ...doCliente.slice(e.assunto ? 1 : 0).map((f) => f.texto), `(Vim pelo site: ${typeof location !== "undefined" ? location.href : ""})`]
    .filter(Boolean)
    .join("\n");
  const pronto = e.passo === "conversa" || e.passo === "mensagem";
  const recomecar = () => {
    setE(inicio);
    setEntrada("");
  };

  return (
    <div className="wp-conversa">
      {aberto && (
        <section role="dialog" aria-label={`Conversa com ${nomeSite}`} className="wp-janela">
          <header className="wp-topo">
            <span className="wp-avatar" aria-hidden>
              <Icone tipo="whatsapp" className="size-5" />
            </span>
            <span className="grid leading-tight">
              <strong>{nomeSite}</strong>
              <small>{digitando ? "digitando…" : "responde pelo WhatsApp"}</small>
            </span>
            <button type="button" className="wp-fechar" aria-label="Fechar a conversa" onClick={() => setAberto(false)}>
              ×
            </button>
          </header>
          <div className="wp-falas" aria-live="polite">
            {e.falas.map((f, i) => (
              <p key={i} className={f.de === "site" ? "wp-fala wp-fala-site" : "wp-fala wp-fala-pessoa"}>
                {f.texto}
              </p>
            ))}
            {digitando && (
              <p className="wp-fala wp-fala-site wp-digitando" aria-label="digitando">
                <span />
                <span />
                <span />
              </p>
            )}
            {e.passo === "assunto" && !digitando && (
              <div className="wp-opcoes">
                {Object.values(t.assuntos).map((a) => (
                  <button key={a} type="button" onClick={() => void enviar(a)}>
                    {a}
                  </button>
                ))}
              </div>
            )}
            <div ref={fim} />
          </div>
          {pronto && (
            <a className="wp-continuar" href={linkWhatsApp(numero, mensagem)} target="_blank" rel="noopener noreferrer">
              <Icone tipo="whatsapp" className="size-5" /> Continuar no WhatsApp
            </a>
          )}
          <form onSubmit={submeter} className="wp-escrever">
            <input
              ref={campo}
              value={entrada}
              onChange={(ev) => setEntrada(ev.target.value)}
              maxLength={1000}
              aria-label="Sua mensagem"
              placeholder={e.passo === "nome" ? "Seu nome" : e.passo === "assunto" ? "Escolha acima ou escreva o assunto" : "Escreva aqui"}
            />
            <button type="submit" aria-label="Enviar" disabled={!entrada.trim() || digitando}>
              <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="currentColor">
                <path d="M3 20l18-8L3 4v6l12 2-12 2z" />
              </svg>
            </button>
          </form>
          {e.falas.length > 2 && (
            <button type="button" className="wp-recomecar" onClick={recomecar}>
              Recomeçar a conversa
            </button>
          )}
        </section>
      )}
      <button type="button" className="wp-botao" aria-expanded={aberto} aria-label={aberto ? "Fechar a conversa" : "Fale conosco pelo WhatsApp"} onClick={() => setAberto(!aberto)}>
        <Icone tipo="whatsapp" className="size-7" />
      </button>
    </div>
  );
}
