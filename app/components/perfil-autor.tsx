// Dados do autor (inscrição e Minha área): nome, CPF, telefone, instituição, titulação, Lattes e ORCID.
import type { ReactNode } from "react";

export const TITULACAO: Record<string, string> = {
  graduando: "Graduando(a)",
  graduacao: "Graduação",
  especializacao: "Especialização",
  mestrando: "Mestrando(a)",
  mestrado: "Mestrado",
  doutorando: "Doutorando(a)",
  doutorado: "Doutorado",
  "pos-doutorado": "Pós-doutorado",
};
export type DadosAutor = { nome: string; cpf: string; telefone: string; instituicao: string; titulacao: string; lattes: string; orcid: string };
export const AUTOR_VAZIO: DadosAutor = { nome: "", cpf: "", telefone: "", instituicao: "", titulacao: "", lattes: "", orcid: "" };

/** CPF com pontos e traço enquanto digita. */
export const mascaraCpf = (v: string) =>
  v
    .replace(/\D/g, "")
    .slice(0, 11)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");

export function Rotulo({ texto, erro, largo, children }: { texto: string; erro?: string; largo?: boolean; children: ReactNode }) {
  return (
    <label className={`grid content-start gap-1.5 ${largo ? "sm:col-span-2" : ""}`}>
      <span className="text-sm font-medium text-terra/80">{texto}</span>
      {children}
      {erro && <span className="text-sm text-[#b3402e]">{erro}</span>}
    </label>
  );
}

/** Os campos, em duas colunas a partir do celular deitado. `antes` entra depois do nome (o e-mail, no cadastro). */
export function CamposAutor({ v, muda, erros = {}, antes }: { v: DadosAutor; muda: (k: keyof DadosAutor, valor: string) => void; erros?: Record<string, string>; antes?: ReactNode }) {
  return (
    <>
      <Rotulo texto="Nome completo (como deve sair na publicação)" erro={erros.nome} largo>
        <input className="campo" required minLength={2} maxLength={120} autoComplete="name" value={v.nome} onChange={(e) => muda("nome", e.target.value)} />
      </Rotulo>
      {antes}
      <Rotulo texto="CPF" erro={erros.cpf}>
        <input className="campo" required inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" value={v.cpf} onChange={(e) => muda("cpf", mascaraCpf(e.target.value))} />
      </Rotulo>
      <Rotulo texto="Telefone ou WhatsApp" erro={erros.telefone}>
        <input className="campo" required type="tel" minLength={8} maxLength={30} autoComplete="tel" placeholder="(00) 00000-0000" value={v.telefone} onChange={(e) => muda("telefone", e.target.value)} />
      </Rotulo>
      <Rotulo texto="Instituição" erro={erros.instituicao}>
        <input className="campo" required minLength={2} maxLength={200} autoComplete="organization" value={v.instituicao} onChange={(e) => muda("instituicao", e.target.value)} />
      </Rotulo>
      <Rotulo texto="Titulação" erro={erros.titulacao}>
        <select className="campo" required value={v.titulacao} onChange={(e) => muda("titulacao", e.target.value)}>
          <option value="" disabled>
            Escolha
          </option>
          {Object.entries(TITULACAO).map(([k, r]) => (
            <option key={k} value={k}>
              {r}
            </option>
          ))}
        </select>
      </Rotulo>
      <Rotulo texto="ORCID (opcional)" erro={erros.orcid}>
        <input className="campo" maxLength={19} placeholder="0000-0000-0000-0000" value={v.orcid} onChange={(e) => muda("orcid", e.target.value.toUpperCase())} />
      </Rotulo>
      <Rotulo texto="Link do Lattes (opcional)" erro={erros.lattes}>
        <input className="campo" type="url" maxLength={200} placeholder="http://lattes.cnpq.br/…" value={v.lattes} onChange={(e) => muda("lattes", e.target.value)} />
      </Rotulo>
    </>
  );
}

export function AceiteTermos({ marcado, muda }: { marcado: boolean; muda: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 text-sm text-terra sm:col-span-2">
      <input type="checkbox" required className="mt-0.5 size-4 shrink-0 accent-[var(--color-mar)]" checked={marcado} onChange={(e) => muda(e.target.checked)} />
      <span>
        Li e aceito os termos de inscrição e a{" "}
        <a href="/privacidade" target="_blank" rel="noreferrer" className="link">
          política de privacidade
        </a>
        .
      </span>
    </label>
  );
}
