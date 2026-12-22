export const PROVIDERS = ["anthropic", "openai", "gemini", "groq", "nvidia", "zai"] as const;
export type AiProvider = (typeof PROVIDERS)[number];
export type AiTestResult =
  | { ok: true; models: string[]; modelFound?: boolean }
  | { ok: false; error: "auth" | "rate-limited" | "provider-error" | "unreachable"; status?: number };

/**
 * Chamadas HTTP aos provedores de IA. Endpoints fixos (sem URL configurável = sem SSRF).
 * Chave sempre em cabeçalho, nunca em query string (não vaza em logs de proxy).
 * Fetch direto em vez de 4 SDKs: um adaptador por provedor, sem dependência nova no Worker (D-38).
 */
export type AiFetch = typeof fetch; // fetch de saída injetável (testes simulam; nada real sai)

const ANTHROPIC_VERSION = "2026-10-21";

function listModelsRequest(provider: Exclude<AiProvider, "zai">, key: string): [string, RequestInit] {
  switch (provider) {
    case "anthropic":
      return [
        "https://api.anthropic.com/v1/models?limit=100",
        { headers: { "x-api-key": key, "anthropic-version": ANTHROPIC_VERSION } },
      ];
    case "openai":
      return ["https://api.openai.com/v1/models", { headers: { authorization: `Bearer ${key}` } }];
    case "groq":
      return ["https://api.groq.com/openai/v1/models", { headers: { authorization: `Bearer ${key}` } }];
    case "nvidia":
      return ["https://integrate.api.nvidia.com/v1/models", { headers: { authorization: `Bearer ${key}` } }];
    case "gemini":
      return [
        "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
        { headers: { "x-goog-api-key": key } },
      ];
  }
}

function modelIds(provider: AiProvider, json: unknown): string[] {
  const j = json as { data?: { id?: unknown }[]; models?: { name?: unknown }[] };
  const raw =
    provider === "gemini"
      ? (j.models ?? []).map((m) => (typeof m.name === "string" ? m.name.replace(/^models\//, "") : ""))
      : (j.data ?? []).map((m) => (typeof m.id === "string" ? m.id : ""));
  return [...new Set(raw.filter((id) => /^[A-Za-z0-9._:/-]{1,100}$/.test(id)))].sort().slice(0, 300);
}

/** Erro HTTP → categoria. Gemini responde 400 (API_KEY_INVALID) para chave ruim. */
export function classify(status: number): Exclude<AiTestResult, { ok: true }>["error"] {
  if (status === 401 || status === 403 || status === 400) return "auth";
  if (status === 429) return "rate-limited";
  return "provider-error";
}

/**
 * Z.ai não tem rota de lista de modelos: o painel oferece os do catálogo (grátis primeiro).
 * Limite conhecido: lista fixa, atualizar quando o Z.ai lançar ou aposentar modelos.
 */
const ZAI_MODELS = ["glm-4.7-flash", "glm-4.5-flash", "glm-5.3-flash", "glm-5.3", "glm-4.6"] as const;

/** Chamada de 1 token: confirma a chave quando a lista de modelos não confirma. null = chave ok. 30 s: modelos que pensam no plano grátis demoram. */
async function oneTokenCheck(f: AiFetch, provider: AiProvider, key: string, model: string) {
  const r = await generate(f, provider, key, model, "", "ok", { maxTokens: 1, timeoutMs: 30_000 });
  if (r.ok) return null;
  return r.status === 0
    ? ({ ok: false, error: "unreachable" } as const)
    : ({ ok: false, error: classify(r.status), status: r.status } as const);
}

/** Testa a chave listando modelos (gratuito). `model` opcional: diz se ele existe para essa chave. */
export async function testConnection(
  f: AiFetch,
  provider: AiProvider,
  key: string,
  model?: string,
): Promise<AiTestResult> {
  if (provider === "zai") {
    const fail = await oneTokenCheck(f, provider, key, model ?? ZAI_MODELS[0]);
    if (fail) return fail;
    const models =
      model && !(ZAI_MODELS as readonly string[]).includes(model) ? [...ZAI_MODELS, model] : [...ZAI_MODELS];
    return model === undefined ? { ok: true, models } : { ok: true, models, modelFound: true };
  }
  const [url, init] = listModelsRequest(provider, key);
  let res: Response;
  try {
    res = await f(url, { ...init, signal: AbortSignal.timeout(10_000) });
  } catch {
    return { ok: false, error: "unreachable" };
  }
  if (!res.ok) {
    await res.body?.cancel();
    return { ok: false, error: classify(res.status), status: res.status };
  }
  const models = modelIds(provider, await res.json().catch(() => ({})));
  // A Nvidia lista modelos até sem chave: com o modelo escolhido, uma chamada de 1 token confirma a chave.
  if (provider === "nvidia" && model !== undefined && models.includes(model)) {
    const fail = await oneTokenCheck(f, provider, key, model);
    if (fail) return fail;
  }
  return model === undefined
    ? { ok: true, models }
    : { ok: true, models, modelFound: models.includes(model) };
}

export type GenerateResult =
  | { ok: true; text: string }
  /** status 0 = rede/timeout. retryAfterMs: espera pedida pelo provedor no 429 (quando informada). */
  | { ok: false; status: number; retryAfterMs?: number };

/** Duração no formato da Groq/OpenAI ("7.66s", "1m2.5s", "450ms") ou segundos puros ("30"). */
function durationMs(v: string | null): number | undefined {
  if (!v) return undefined;
  if (/^\d+(\.\d+)?$/.test(v.trim())) return Number(v) * 1000;
  const m = /^(?:(\d+)h)?(?:(\d+)m(?!s))?(?:(\d+(?:\.\d+)?)s)?(?:(\d+)ms)?$/.exec(v.trim());
  if (!m || !m[0]) return undefined;
  return ((Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0)) * 1000 + Number(m[4] ?? 0);
}
/** Quanto esperar depois de um 429: retry-after, senão os relógios de limite da Groq/OpenAI. */
export function retryAfterMs(h: Headers): number | undefined {
  for (const name of ["retry-after", "x-ratelimit-reset-tokens", "x-ratelimit-reset-requests"]) {
    const ms = durationMs(h.get(name));
    if (ms !== undefined && Number.isFinite(ms)) return ms;
  }
  return undefined;
}

const MAX_TOKENS = 1024; // folga para modelos que pensam antes de responder (o JSON em si é curto)

function generateRequest(
  provider: AiProvider,
  key: string,
  model: string,
  system: string,
  user: string,
  maxTokens = MAX_TOKENS,
): [string, RequestInit] {
  const json = { "content-type": "application/json" };
  switch (provider) {
    case "anthropic":
      return [
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: { ...json, "x-api-key": key, "anthropic-version": ANTHROPIC_VERSION },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            system,
            messages: [{ role: "user", content: user }],
          }),
        },
      ];
    case "nvidia":
    case "zai":
      // Formato OpenAI, mas nem todo modelo do catálogo aceita response_format/max_completion_tokens: o pedido de
      // JSON vai no prompt (o domínio já valida a resposta).
      return [
        provider === "nvidia"
          ? "https://integrate.api.nvidia.com/v1/chat/completions"
          : "https://api.z.ai/api/paas/v4/chat/completions",
        {
          method: "POST",
          headers: { ...json, authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            messages: [
              ...(system ? [{ role: "system", content: system }] : []),
              { role: "user", content: user },
            ],
          }),
        },
      ];
    case "openai":
    case "groq":
      return [
        provider === "openai"
          ? "https://api.openai.com/v1/chat/completions"
          : "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: { ...json, authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            max_completion_tokens: maxTokens,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }),
        },
      ];
    case "gemini":
      return [
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: { ...json, "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: user }] }],
            generationConfig: { responseMimeType: "application/json", maxOutputTokens: maxTokens },
          }),
        },
      ];
  }
}

function outputText(provider: AiProvider, json: unknown): string {
  const j = json as {
    content?: { type?: string; text?: string }[];
    choices?: { message?: { content?: string } }[];
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  if (provider === "anthropic")
    return (j.content ?? [])
      .filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("");
  if (provider === "gemini")
    return (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  return j.choices?.[0]?.message?.content ?? "";
}

/** Uma chamada de texto ao provedor. Não interpreta o conteúdo; quem decide é o domínio. */
export async function generate(
  f: AiFetch,
  provider: AiProvider,
  key: string,
  model: string,
  system: string,
  user: string,
  /** Moderação usa o padrão (curto e rápido); tradução de notícia pede mais texto e mais tempo. */
  opts: { maxTokens?: number; timeoutMs?: number } = {},
): Promise<GenerateResult> {
  const [url, init] = generateRequest(provider, key, model, system, user, opts.maxTokens);
  let res: Response;
  try {
    res = await f(url, { ...init, signal: AbortSignal.timeout(opts.timeoutMs ?? 8_000) });
  } catch {
    return { ok: false, status: 0 };
  }
  if (!res.ok) {
    // Motivo da recusa no log do Worker (wrangler tail); a mensagem de erro do provedor não traz a chave.
    const why = (await res.text().catch(() => "")).slice(0, 300);
    console.warn(JSON.stringify({ ai: provider, status: res.status, why }));
    const wait = res.status === 429 ? retryAfterMs(res.headers) : undefined;
    return wait === undefined
      ? { ok: false, status: res.status }
      : { ok: false, status: res.status, retryAfterMs: wait };
  }
  const json: unknown = await res.json().catch(() => null);
  return { ok: true, text: outputText(provider, json).slice(0, Math.max(20_000, (opts.maxTokens ?? 0) * 6)) };
}
