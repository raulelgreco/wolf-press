/** Estatísticas de visitas e curtidas: só contadores por dia, sem IP e sem cookie. */

/** Número de curtidas mostrado ao público (pedido do dono): começa em ×5 e cai para perto de ×1,5. O painel mostra o real. */
export const curtidasPublicas = (n: number) => (n > 0 ? Math.round(1.5 * n + 3.5 * Math.sqrt(n)) : 0);

const ORIGENS: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"],
  [/(^|\.)(facebook\.com|fb\.me)$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/^(t\.co|x\.com|twitter\.com)$/, "X (Twitter)"],
  [/(^|\.)youtube\.com$/, "YouTube"],
  [/(chatgpt\.com|openai\.com)$/, "ChatGPT"],
  [/(^|\.)(claude\.ai|perplexity\.ai)$/, "Outras IAs"],
];

/** De onde a pessoa veio: nome conhecido, o domínio do site, ou "Direto" (digitou, favorito, app sem referência). */
export function origemDe(ref: string | undefined, host: string) {
  if (!ref) return "Direto";
  let h: string;
  try {
    h = new URL(ref).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "Direto";
  }
  if (!h || h === host.replace(/^www\./, "")) return "Direto";
  return ORIGENS.find(([re]) => re.test(h))?.[1] ?? h.slice(0, 60);
}

export const aparelhoDe = (ua: string) => (/iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "celular" : "computador");

/** Dia no horário de Brasília (UTC−3, sem horário de verão). */
export const diaBrasil = (agora = Date.now()) => new Date(agora - 3 * 3_600_000).toISOString().slice(0, 10);

/** Endereço guardado: só o caminho, sem busca nem âncora; nada do painel ou da API. */
export function caminhoValido(c: unknown) {
  if (typeof c !== "string" || !c.startsWith("/") || c.length > 200) return null;
  const p = c.split(/[?#]/)[0]!.replace(/\/+$/, "") || "/";
  return /^\/(admin|api)(\/|$)/.test(p) ? null : p;
}
