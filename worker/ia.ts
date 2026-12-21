// IA a serviço do site: assistente de conversa (botão de WhatsApp) e revisão ortográfica dos textos enviados.
// Usa as chaves cadastradas no painel (Ferramentas → IA), na ordem; a primeira que responder vale.
import { importKek, open } from "./aead";
import { generate, type AiFetch, type AiProvider } from "./ai";
import { textoDoBloco } from "./docx";

/** Pergunta à IA; null quando não há chave ou nenhuma respondeu. */
export async function perguntarIA(env: Env, system: string, user: string, opts: { maxTokens?: number; timeoutMs?: number } = {}, f: AiFetch = fetch) {
  const { results: chaves } = await env.DB.prepare("SELECT id, provider, model, sealed FROM ai_keys ORDER BY created_at").all<{ id: string; provider: AiProvider; model: string; sealed: string }>();
  if (!chaves.length || !env.KEK) return null;
  const kek = await importKek(env.KEK);
  for (const c of chaves) {
    let key: string;
    try {
      key = new TextDecoder().decode(await open(kek, c.sealed, `ai_key:${c.id}`));
    } catch {
      continue;
    }
    const r = await generate(f, c.provider, key, c.model, system, user, opts);
    if (r.ok && r.text.trim()) return r.text.trim();
  }
  return null;
}
export const temIA = async (env: Env) => !!env.KEK && !!(await env.DB.prepare("SELECT 1 FROM ai_keys LIMIT 1").first());

// ---------- revisão ortográfica ----------
export const PROMPT_ORTOGRAFIA = `Você é revisor de textos acadêmicos jurídicos em português do Brasil.
Receberá parágrafos numerados no formato [n] texto. Aponte SOMENTE erros de ortografia, acentuação, concordância, regência, crase e pontuação evidentes. Não reescreva estilo, não mude termos técnicos, citações, nomes nem referências.
Responda APENAS com JSON: uma lista de objetos {"p": número do parágrafo, "trecho": "texto exato como está no parágrafo (curto, só o necessário)", "sugestao": "texto corrigido", "motivo": "explicação curta"}. Se não houver erros, responda [].`;

export type Sugestao = { p: number; inicio: number; fim: number; trecho: string; sugestao: string; motivo: string };

/** Lê a resposta da IA e guarda só sugestões cujo trecho existe (uma vez, no parágrafo) e que mudam algo. */
export function sugestoesValidas(html: string, resposta: string): Sugestao[] {
  const m = resposta.match(/\[[\s\S]*\]/);
  if (!m) return [];
  let lista: unknown;
  try {
    lista = JSON.parse(m[0]);
  } catch {
    return [];
  }
  if (!Array.isArray(lista)) return [];
  const out: Sugestao[] = [];
  for (const x of lista.slice(0, 200)) {
    if (!x || typeof x !== "object") continue;
    const { p, trecho, sugestao, motivo } = x as Record<string, unknown>;
    if (typeof p !== "number" || typeof trecho !== "string" || typeof sugestao !== "string" || !trecho || trecho === sugestao || trecho.length > 300 || sugestao.length > 300) continue;
    const t = textoDoBloco(html, p);
    if (!t) continue;
    const i = t.indexOf(trecho);
    if (i < 0 || t.indexOf(trecho, i + 1) >= 0) continue; // ambíguo: o trecho aparece mais de uma vez
    if (out.some((o) => o.p === p && i < o.fim && o.inicio < i + trecho.length)) continue; // sobreposto
    out.push({ p, inicio: i, fim: i + trecho.length, trecho, sugestao, motivo: typeof motivo === "string" ? motivo.slice(0, 300) : "" });
  }
  return out;
}

/** Parágrafos do texto em pedaços de até ~12 mil caracteres, para caber na resposta da IA. */
export function blocosParaRevisar(html: string, max = 12_000) {
  const partes: string[] = [];
  let atual = "";
  for (let p = 0; p < 5000; p++) {
    const t = textoDoBloco(html, p);
    if (t === null) {
      if (!html.includes(`data-p="${p}"`) && !html.includes(`data-p="${p + 1}"`)) break;
      continue;
    }
    if (!t.trim()) continue;
    const linha = `[${p}] ${t}\n`;
    if (atual && atual.length + linha.length > max) {
      partes.push(atual);
      atual = "";
    }
    atual += linha;
  }
  if (atual) partes.push(atual);
  return partes;
}

// ---------- assistente (conversa do botão de WhatsApp) ----------
export type Fala = { de: "pessoa" | "site"; texto: string };
export function promptAssistente(site: { nome: string; descricao: string; contato: string; servicos: string[]; chamadas: string[] }) {
  return `Você é o atendimento virtual do site "${site.nome}". ${site.descricao}
Fale português do Brasil, com frases curtas, gentis e claras (no máximo 4 frases). Use só as informações abaixo; se não souber, diga que a equipe responde pelo WhatsApp. Nunca invente preços, prazos ou promessas.
No fim, quando já souber o que a pessoa quer, convide-a a tocar em "Continuar no WhatsApp" para falar com a equipe.
Contato: ${site.contato}
Serviços: ${site.servicos.join("; ") || "(não informados)"}
Chamadas abertas para publicação: ${site.chamadas.join("; ") || "nenhuma no momento"}`;
}
export const conversaParaTexto = (falas: Fala[]) => falas.map((f) => `${f.de === "pessoa" ? "Pessoa" : "Atendimento"}: ${f.texto}`).join("\n");
