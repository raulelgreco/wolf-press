import { z } from "zod";
import { linhasDoPlano } from "../app/tipos";

/** Um campo do Formulário próprio (item da página): rótulo, tipo, opções (uma por linha) e se é obrigatório. */
export type CampoForm = { id: string; title: string; tipo: string; body: string; extra: string };

const MAX: Record<string, number> = { texto: 200, email: 200, telefone: 40, paragrafo: 5000, opcoes: 200 };

/** Confere as respostas contra os campos do painel; o que não é campo é ignorado. Erro = código que o site traduz. */
export function conferirRespostas(campos: CampoForm[], valores: Record<string, string>) {
  const erros: Record<string, string> = {};
  const linhas: [string, string][] = [];
  let nome = "";
  let email = "";
  for (const c of campos) {
    const v = (valores[c.id] ?? "").trim();
    const obrigatorio = !!(JSON.parse(c.extra || "{}") as { obrigatorio?: boolean }).obrigatorio;
    if (!v) {
      if (obrigatorio) erros[c.id] = "obrigatorio";
      continue;
    }
    if (v.length > (MAX[c.tipo] ?? 200)) erros[c.id] = "longo";
    else if (c.tipo === "email" && !z.email().safeParse(v).success) erros[c.id] = "email";
    else if (c.tipo === "telefone" && !/^[\d\s()+.-]{6,}$/.test(v)) erros[c.id] = "telefone";
    else if (c.tipo === "opcoes" && !linhasDoPlano(c.body).includes(v)) erros[c.id] = "opcao";
    linhas.push([c.title, v]);
    if (c.tipo === "email" && !email) email = v;
    if (c.tipo === "texto" && !nome) nome = v;
  }
  return Object.keys(erros).length ? { ok: false as const, erros } : { ok: true as const, linhas, nome, email };
}

export const FormularioInput = z.object({
  campos: z.record(z.string().max(60), z.string().max(10_000)).refine((o) => Object.keys(o).length <= 60),
  // Campo escondido: pessoa não preenche, robô sim.
  website: z.string().max(500).optional(),
});
