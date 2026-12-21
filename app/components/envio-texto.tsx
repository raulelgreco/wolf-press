// Envio do texto (Word) para uma chamada: pede para entrar ou se cadastrar, depois os dados completos, e mostra o formulário.
// Usado pela página da chamada (ex.: extensoes/vox-juris); o servidor está em worker/index.ts (/api/conta/submissoes).
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api, ApiError } from "../api";

type Estado = { ativo: boolean; conta: { email: string; nome: string; completo: boolean } | null };

export function EnvioTexto({ itemId, voltar }: { itemId: string; voltar: string }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [fase, setFase] = useState<"" | "enviando" | "enviado">("");
  const [erro, setErro] = useState("");
  useEffect(() => {
    api<Estado>("/conta/estado").then(setEstado, () => setEstado({ ativo: false, conta: null }));
  }, []);

  if (!estado) return <p className="text-terra">Carregando…</p>;
  if (!estado.ativo) return null;
  if (!estado.conta)
    return (
      <div className="grid gap-4">
        <p className="text-lg">Para enviar o seu texto, faça o seu cadastro ou entre (Google, Microsoft, ORCID ou e-mail e senha).</p>
        <a href={`/conta/entrar?cadastro=1&destino=${encodeURIComponent(voltar)}`} className="btn btn-lima w-fit">
          Quero me inscrever
        </a>
      </div>
    );
  if (!estado.conta.completo)
    return (
      <div className="grid gap-4">
        <p className="text-lg">Falta completar os seus dados (CPF, telefone, instituição e titulação) para se inscrever.</p>
        <Link to="/conta#dados" className="btn btn-lima w-fit">
          Completar meus dados
        </Link>
      </div>
    );
  if (fase === "enviado")
    return (
      <div role="status" className="surgir grid gap-3 rounded-[1.5rem] bg-lima/40 p-6 text-terra-escura">
        <p className="text-lg font-semibold">Texto recebido! Os organizadores foram avisados.</p>
        <p>
          Acompanhe a avaliação em <Link to="/conta" className="underline">Minha área</Link>. Você também recebe as respostas por e-mail.
        </p>
      </div>
    );

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const arq = f.get("arquivo");
    if (arq instanceof File && arq.size > 10_000_000) return setErro("O arquivo passa de 10 MB.");
    f.set("item", itemId);
    setFase("enviando");
    setErro("");
    try {
      await api("/conta/submissoes", { method: "POST", body: f });
      setFase("enviado");
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar. Tente de novo.");
      setFase("");
    }
  }

  const rotulo = "text-sm font-medium opacity-80";
  return (
    <form onSubmit={enviar} className="grid gap-5">
      <p className="text-sm opacity-80">
        Enviando como <strong>{estado.conta.nome || estado.conta.email}</strong>.
      </p>
      <label className="grid gap-2">
        <span className={rotulo}>Título do texto</span>
        <input name="titulo" className="campo" required maxLength={300} />
      </label>
      <label className="grid gap-2">
        <span className={rotulo}>Resumo</span>
        <textarea name="resumo" className="campo" required rows={6} maxLength={5000} />
      </label>
      <label className="grid gap-2">
        <span className={rotulo}>Coautores (se houver)</span>
        <input name="coautores" className="campo" maxLength={500} />
      </label>
      <label className="grid gap-2">
        <span className={rotulo}>Arquivo em Word (.docx, até 10 MB)</span>
        <input name="arquivo" type="file" required accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="campo" />
      </label>
      <button type="submit" className="btn btn-lima w-fit" disabled={fase === "enviando"}>
        {fase === "enviando" ? "Enviando…" : "Enviar meu texto"}
      </button>
      {erro && (
        <p role="alert" className="surgir text-[#b3402e]">
          {erro}
        </p>
      )}
    </form>
  );
}
