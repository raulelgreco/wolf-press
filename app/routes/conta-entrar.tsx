// /conta/entrar: tela cheia como a do painel. Em cima Google, Microsoft e ORCID; embaixo e-mail e senha
// (entrar, criar cadastro com os dados do autor, esqueci a senha). Também abre o link do e-mail (?t=) e
// termina a entrada pelo provedor que não informa o e-mail (?vincular=1).
import { useState, type FormEvent } from "react";
import { redirect, useNavigate } from "react-router";
import type { Route } from "./+types/conta-entrar";
import { api, ApiError } from "../api";
import { useDadosSite } from "../components/admin-ui";
import { AparenciaContexto } from "../components/identidade";
import { CARTAO_ENTRADA, Etiqueta, TelaEntrada } from "../components/tela-entrada";
import { AceiteTermos, AUTOR_VAZIO, CamposAutor, Rotulo, type DadosAutor } from "../components/perfil-autor";

type Estado = { ativo: boolean; provedores: Record<"google" | "microsoft" | "orcid", boolean>; conta: unknown };
type Vinculo = { provedor: string; nome: string; email: string };
type Modo = "entrar" | "cadastro" | "esqueci" | "vincular";
const NOME_PROVEDOR: Record<string, string> = { google: "o Google", microsoft: "a Microsoft", orcid: "o ORCID" };

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const url = new URL(request.url);
  const destino = url.searchParams.get("destino") || "/conta";
  const token = url.searchParams.get("t");
  let erro = "";
  if (token) {
    // O link do e-mail: troca pelo acesso e segue para onde a pessoa ia.
    try {
      const r = await api<{ destino: string }>("/conta/entrar", { method: "POST", json: { token } });
      return redirect(r.destino);
    } catch (e) {
      erro = e instanceof ApiError ? e.message : "Não foi possível entrar.";
    }
  }
  const estado = await api<Estado>("/conta/estado");
  if (estado.conta && !token) return redirect(destino);
  const e = url.searchParams.get("erro") ?? "";
  if (e.startsWith("desligado-")) erro = `Entrar com ${NOME_PROVEDOR[e.slice(10)] ?? "esse botão"} ainda não está disponível. Use o e-mail e a senha.`;
  else if (NOME_PROVEDOR[e]) erro = `Não foi possível entrar com ${NOME_PROVEDOR[e]}. Tente de novo ou use o e-mail e a senha.`;
  const vinculo = url.searchParams.get("vincular") ? await api<Vinculo>("/conta/vincular").catch(() => null) : null;
  const modo: Modo = vinculo ? "vincular" : url.searchParams.get("cadastro") ? "cadastro" : "entrar";
  return { estado, erro, destino, vinculo, modo };
}

export const meta = () => [{ title: "Entrar" }, { name: "robots", content: "noindex" }];

export default function ContaEntrar({ loaderData }: Route.ComponentProps) {
  const site = useDadosSite();
  return (
    <AparenciaContexto.Provider value={site.aparencia}>
      <TelaEntrada marca="site" site={site} frase={["Sua pesquisa ", "publicada", " com cuidado."]} boasVindas={`Inscreva-se, envie seu texto e acompanhe a avaliação em ${site.nome || "nosso site"}.`}>
        {loaderData.estado.ativo ? <Cartao {...loaderData} /> : <p className="text-lg text-terra">Esta área ainda não está aberta.</p>}
      </TelaEntrada>
    </AparenciaContexto.Provider>
  );
}

// ---------- Botões dos provedores ----------
const LOGO: Record<string, React.ReactNode> = {
  google: (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
      <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z" />
      <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" />
    </svg>
  ),
  microsoft: (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#F25022" d="M2 2h9.5v9.5H2z" />
      <path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z" />
      <path fill="#00A4EF" d="M2 12.5h9.5V22H2z" />
      <path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z" />
    </svg>
  ),
  orcid: (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <circle cx="12" cy="12" r="12" fill="#A6CE39" />
      <text x="12" y="16.2" textAnchor="middle" fontSize="11" fontWeight="700" fontFamily="Arial, sans-serif" fill="#fff">iD</text>
    </svg>
  ),
};
function Provedores({ destino }: { destino: string }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {(["google", "microsoft", "orcid"] as const).map((p) => (
        <a
          key={p}
          href={`/api/conta/${p}?destino=${encodeURIComponent(destino)}`}
          className="flex items-center justify-center gap-2 rounded-xl bg-white px-2 py-2.5 text-sm font-semibold text-terra-escura shadow-[inset_0_0_0_1px_var(--color-linha)] transition-[background-color,transform] duration-150 hover:bg-creme active:scale-[0.97]"
        >
          {LOGO[p]}
          {p === "orcid" ? "ORCID" : p === "google" ? "Google" : "Microsoft"}
        </a>
      ))}
    </div>
  );
}
const Ou = () => (
  <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-terra/60">
    <span className="h-px flex-1 bg-linha" />
    ou
    <span className="h-px flex-1 bg-linha" />
  </div>
);

function CampoSenha({ valor, muda, nova, igualA }: { valor: string; muda: (v: string) => void; nova: boolean; igualA?: string }) {
  const [ver, setVer] = useState(false);
  return (
    <span className="relative block">
      <input
        // Confirmação: o navegador avisa e não deixa enviar enquanto as duas senhas forem diferentes.
        ref={(el) => void el?.setCustomValidity(igualA !== undefined && valor !== igualA ? "As senhas não são iguais" : "")}
        className="campo block w-full pr-12"
        type={ver ? "text" : "password"}
        required
        minLength={nova ? 8 : 1}
        maxLength={200}
        autoComplete={nova ? "new-password" : "current-password"}
        value={valor}
        onChange={(e) => muda(e.target.value)}
      />
      <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Esconder a senha" : "Mostrar a senha"} className="absolute inset-y-0 right-2 grid w-9 place-items-center text-terra/70 hover:text-terra-escura">
        <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {ver && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </span>
  );
}

// ---------- O cartão ----------
function Cartao({ erro: erroInicial, destino, vinculo, modo: modoInicial }: { erro: string; destino: string; vinculo: Vinculo | null; modo: Modo }) {
  const navegar = useNavigate();
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState(erroInicial);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [email, setEmail] = useState(vinculo?.email ?? "");
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [autor, setAutor] = useState<DadosAutor>(AUTOR_VAZIO);
  const [termos, setTermos] = useState(false);
  const trocar = (m: Modo) => (setModo(m), setErro(""), setErros({}), setAviso(""));

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    setErros({});
    try {
      if (modo === "entrar") {
        await api("/conta/login", { method: "POST", json: { email, senha } });
        return navegar(destino);
      }
      if (modo === "cadastro") {
        await api("/conta/cadastro", { method: "POST", json: { ...autor, email, senha, termos } });
        setAviso(`Quase pronto: enviamos um link para ${email}. Abra o e-mail e clique nele para confirmar o cadastro (vale por 15 minutos).`);
      } else if (modo === "vincular") {
        await api("/conta/vincular", { method: "POST", json: { email } });
        setAviso(`Enviamos um link para ${email}. Abra o e-mail e clique nele para terminar (vale por 15 minutos). Depois disso, entra direto pelo botão.`);
      } else {
        await api("/conta/link", { method: "POST", json: { email, destino: "/conta?senha=nova" } });
        setAviso(`Se ${email} tiver cadastro, enviamos um link para criar uma senha nova (vale por 15 minutos).`);
      }
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar. Tente de novo.");
      if (err instanceof ApiError) setErros(err.campos);
    } finally {
      setEnviando(false);
    }
  }

  const titulo = { entrar: "Entrar", cadastro: "Criar cadastro", esqueci: "Esqueci a senha", vincular: "Confirme o seu e-mail" }[modo];
  const dica = {
    entrar: "Para se inscrever nas chamadas, enviar seus textos e acompanhar a avaliação.",
    cadastro: "Preencha uma vez; os dados vão para as suas inscrições.",
    esqueci: "Mandamos um link para o seu e-mail; por ele você cria uma senha nova.",
    vincular: `Olá${vinculo?.nome ? `, ${vinculo.nome}` : ""}! ${vinculo ? `Entrando com ${NOME_PROVEDOR[vinculo.provedor] ?? "o provedor"} pela primeira vez` : "Primeira vez"}: confirme o seu e-mail para terminar.`,
  }[modo];
  const largo = modo === "cadastro";

  return (
    <form onSubmit={enviar} className={`${CARTAO_ENTRADA} ${largo ? "max-w-xl" : "max-w-md"}`} style={{ ["--d" as string]: "120ms" }}>
      <Etiqueta>Área do autor</Etiqueta>
      <h1 className="text-3xl font-bold tracking-[-0.02em] text-terra-escura">{titulo}</h1>
      <p className="-mt-2 text-sm text-terra/75">{dica}</p>

      {aviso ? (
        <p role="status" className="surgir rounded-[1.25rem] bg-lima/35 p-5 font-semibold text-terra-escura">
          {aviso}
        </p>
      ) : (
        <>
          {(modo === "entrar" || modo === "cadastro") && (
            <>
              <Provedores destino={destino} />
              <Ou />
            </>
          )}
          <div className={`grid gap-4 ${largo ? "sm:grid-cols-2" : ""}`}>
            {modo === "cadastro" ? (
              <CamposAutor
                v={autor}
                muda={(k, valor) => setAutor((a) => ({ ...a, [k]: valor }))}
                erros={erros}
                antes={
                  <Rotulo texto="E-mail" erro={erros.email} largo>
                    <input className="campo block w-full" type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </Rotulo>
                }
              />
            ) : (
              <Rotulo texto="E-mail" erro={erros.email}>
                <input className="campo block w-full" type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Rotulo>
            )}
            {(modo === "entrar" || modo === "cadastro") && (
              <Rotulo texto={modo === "cadastro" ? "Crie uma senha (8 caracteres ou mais)" : "Senha"} erro={erros.senha} largo={largo}>
                <CampoSenha valor={senha} muda={setSenha} nova={modo === "cadastro"} />
              </Rotulo>
            )}
            {modo === "cadastro" && (
              <Rotulo texto="Confirme a senha" erro={senha2 && senha2 !== senha ? "As senhas não são iguais" : undefined} largo>
                <CampoSenha valor={senha2} muda={setSenha2} nova igualA={senha} />
              </Rotulo>
            )}
            {modo === "cadastro" && <AceiteTermos marcado={termos} muda={setTermos} />}
          </div>
          {erro && (
            <p role="alert" className="text-sm text-[#b3402e]">
              {erro}
            </p>
          )}
          <button type="submit" className="btn mt-1 py-3 text-base" disabled={enviando}>
            {enviando ? "Enviando…" : { entrar: "Entrar", cadastro: "Criar cadastro", esqueci: "Receber o link", vincular: "Receber o link" }[modo]}
          </button>
        </>
      )}

      <div className="grid justify-items-center gap-2 text-sm text-terra">
        {modo === "entrar" ? (
          <>
            <p>
              Não tem cadastro?{" "}
              <button type="button" className="link font-semibold" onClick={() => trocar("cadastro")}>
                Cadastre-se
              </button>
            </p>
            <button type="button" className="link" onClick={() => trocar("esqueci")}>
              Esqueci a senha
            </button>
          </>
        ) : (
          <p>
            Já tem cadastro?{" "}
            <button type="button" className="link font-semibold" onClick={() => trocar("entrar")}>
              Entrar
            </button>
          </p>
        )}
        <a href="/" className="link text-terra/75">
          ← Voltar ao site
        </a>
      </div>
    </form>
  );
}
