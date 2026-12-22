/**
 * Atualização na Cloudflare pela cópia do site no GitHub: o painel grava a versão nova do núcleo na cópia
 * (um commit no main) e a publicação automática da Cloudflare publica. Personalização do site nunca é sobrescrita.
 */
import { unzipSync } from "fflate";
import { consultarAtualizacao, ENDERECO_VERSAO, verificarVersao, type VersaoAssinada } from "./versoes";

/** SHA-1 de blob do git ("blob <tamanho>\0" + conteúdo), para comparar com a árvore do repositório. */
export async function blobSha(bytes: Uint8Array): Promise<string> {
  const cab = new TextEncoder().encode(`blob ${bytes.byteLength}\0`);
  const tudo = new Uint8Array(cab.byteLength + bytes.byteLength);
  tudo.set(cab);
  tudo.set(bytes, cab.byteLength);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-1", tudo as BufferSource));
  return [...h].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Sempre do site: nunca escritos nem apagados pela atualização. */
const DO_SITE = (c: string) => c === "wrangler.jsonc" || c.startsWith("extensoes/") || c.startsWith(".dev.vars") || c === ".dev.vars";
/** Do site, mas o núcleo traz a primeira versão: criado se o site ainda não tem (senão o build quebra), nunca trocado depois. */
const INICIAIS = new Set(["extensoes/tipos.ts"]);
/** Sem a versão-base para comparar (primeira atualização), estes costumam ser personalizados: não tocar. */
const SEM_BASE = new Set(["package.json", "README.md", "public/favicon.svg"]);

export type Plano = { mudar: string[]; apagar: string[]; mantidos: string[] };

/**
 * Tudo por SHA de blob (sem abrir o pacote): repo = main da cópia; novo = lista assinada da versão nova;
 * base = lista assinada da versão instalada (ou null). Arquivo que o site mudou em relação à base é personalização:
 * fica como está e vai para "mantidos".
 */
export function planejarAtualizacao(o: { repo: Map<string, string>; novo: Record<string, string>; base: Record<string, string> | null; outrasBases?: Record<string, string>[] }): Plano {
  const plano: Plano = { mudar: [], apagar: [], mantidos: [] };
  // outrasBases: versão que já está na cópia mas não chegou a ser publicada (a publicação falhou). Arquivo igual a
  // qualquer versão conhecida é do núcleo, não personalização do site.
  const doNucleo = (caminho: string, sha: string | undefined) => [o.base ?? {}, ...(o.outrasBases ?? [])].some((b) => b[caminho] === sha);
  for (const [caminho, sha] of Object.entries(o.novo)) {
    const noRepo = o.repo.get(caminho);
    if (DO_SITE(caminho)) {
      if (INICIAIS.has(caminho) && noRepo === undefined) plano.mudar.push(caminho);
      continue;
    }
    if (noRepo === sha) continue;
    if (!o.base) {
      if (!SEM_BASE.has(caminho)) plano.mudar.push(caminho);
      else if (noRepo) plano.mantidos.push(caminho);
    } else if (doNucleo(caminho, noRepo)) plano.mudar.push(caminho);
    else plano.mantidos.push(caminho);
  }
  if (o.base)
    for (const [caminho, sha] of Object.entries(o.base)) {
      if (caminho in o.novo || DO_SITE(caminho)) continue;
      const noRepo = o.repo.get(caminho);
      if (noRepo === undefined) continue;
      if (doNucleo(caminho, noRepo)) plano.apagar.push(caminho);
      else plano.mantidos.push(caminho);
    }
  return plano;
}

/** Campos do package.json que são do site; o resto (dependências, comandos, ajustes) acompanha o núcleo. */
const DO_SITE_NO_PACOTE = ["name", "version", "description"] as const;
type Pacote = Record<string, unknown> & { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

/**
 * package.json do núcleo com nome, versão e descrição do site. Precisa andar junto com o pnpm-lock.yaml do núcleo:
 * se os dois discordam, a Cloudflare recusa montar o site. null = o site tem dependência que o núcleo não conhece
 * (aí não dá para trocar sem um pnpm install de verdade) ou o arquivo do site não é JSON.
 */
export function mesclarPackageJson(doSite: string, doNucleo: string): string | null {
  let site: Pacote, nucleo: Pacote;
  try {
    site = JSON.parse(doSite) as Pacote;
    nucleo = JSON.parse(doNucleo) as Pacote;
  } catch {
    return null;
  }
  for (const grupo of ["dependencies", "devDependencies"] as const)
    for (const nome of Object.keys(site[grupo] ?? {})) if (!nucleo.dependencies?.[nome] && !nucleo.devDependencies?.[nome]) return null;
  const saida: Pacote = { ...nucleo };
  for (const campo of DO_SITE_NO_PACOTE) if (campo in site) saida[campo] = site[campo];
  return JSON.stringify(saida, null, 2) + "\n";
}

/** Chamada à API do GitHub: (método, caminho, corpo) → JSON. Injetável nos testes. */
export type ApiGitHub = (metodo: string, caminho: string, corpo?: unknown) => Promise<any>;

/** Cliente real: chave limitada à cópia do site; nenhum dado pessoal sai além do necessário para a API. */
export function clienteGitHub(chave: string): ApiGitHub {
  return async (metodo, caminho, corpo) => {
    const r = await fetch(`https://api.github.com${caminho}`, {
      method: metodo,
      headers: {
        authorization: `Bearer ${chave}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "wolf-press",
        ...(corpo ? { "content-type": "application/json" } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status}${(dados as { message?: string }).message ? `: ${(dados as { message: string }).message}` : ""}`);
    return dados;
  };
}

const arvoreDoCommit = async (gh: ApiGitHub, repo: string, commit: string) => (await gh("GET", `/repos/${repo}/git/commits/${commit}`)).tree.sha as string;
const headDoMain = async (gh: ApiGitHub, repo: string) => (await gh("GET", `/repos/${repo}/git/ref/heads/main`)).object.sha as string;

/** Commit atual do main e a árvore (caminho → SHA do blob) só com arquivos. */
export async function lerRepositorio(gh: ApiGitHub, repo: string) {
  const commit = await headDoMain(gh, repo);
  const t = await gh("GET", `/repos/${repo}/git/trees/${await arvoreDoCommit(gh, repo, commit)}?recursive=1`);
  if (t.truncated) throw new Error("O repositório é grande demais para ler de uma vez");
  const arvore = new Map<string, string>((t.tree as { path: string; type: string; sha: string }[]).filter((e) => e.type === "blob").map((e) => [e.path, e.sha]));
  return { commit, arvore };
}

const comoTexto = (b: Uint8Array) => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b);
  } catch {
    return null;
  }
};

async function commitar(gh: ApiGitHub, repo: string, lido: string, entradas: unknown[] | null, arvoreFinal: string | null, mensagem: string) {
  const atual = await headDoMain(gh, repo);
  if (atual !== lido) throw new Error("A cópia no GitHub mudou durante a atualização; tente de novo");
  const tree = arvoreFinal ?? (await gh("POST", `/repos/${repo}/git/trees`, { base_tree: await arvoreDoCommit(gh, repo, atual), tree: entradas })).sha;
  const novo = (await gh("POST", `/repos/${repo}/git/commits`, { message: mensagem, tree, parents: [atual] })).sha as string;
  await gh("PATCH", `/repos/${repo}/git/refs/heads/main`, { sha: novo, force: false });
  return { anterior: atual, novo };
}

/** Grava num commit no main (texto direto na árvore; binário como blob; apagar = sha null). */
export async function gravarNoGitHub(gh: ApiGitHub, repo: string, lido: string, mudar: Record<string, Uint8Array>, apagar: string[], mensagem: string) {
  if (!Object.keys(mudar).length && !apagar.length) return { anterior: lido, novo: lido };
  if ((await headDoMain(gh, repo)) !== lido) throw new Error("A cópia no GitHub mudou durante a atualização; tente de novo");
  const entradas: unknown[] = [];
  for (const [caminho, bytes] of Object.entries(mudar)) {
    const texto = comoTexto(bytes);
    if (texto !== null) entradas.push({ path: caminho, mode: "100644", type: "blob", content: texto });
    else {
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      const { sha } = await gh("POST", `/repos/${repo}/git/blobs`, { content: btoa(bin), encoding: "base64" });
      entradas.push({ path: caminho, mode: "100644", type: "blob", sha });
    }
  }
  for (const caminho of apagar) entradas.push({ path: caminho, mode: "100644", type: "blob", sha: null });
  return commitar(gh, repo, lido, entradas, null, mensagem);
}

/** Voltar: commit novo no main com a árvore de um commit anterior (o histórico fica inteiro). */
export async function voltarNoGitHub(gh: ApiGitHub, repo: string, commitAlvo: string, mensagem: string) {
  const arvore = await arvoreDoCommit(gh, repo, commitAlvo);
  return commitar(gh, repo, await headDoMain(gh, repo), null, arvore, mensagem);
}

const VERSOES = "https://github.com/raulelgreco/wolf-press/releases/download";
const sha256 = async (b: Uint8Array) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Lista assinada de arquivos da versão instalada, para saber o que o site personalizou; sem ela, null. */
async function listaDaInstalada(baixar: (url: string) => Promise<Response>, chaves: string[], instalada: string) {
  try {
    const r = await baixar(`${VERSOES}/v${instalada}/versao.json`);
    if (!r.ok) return null;
    const d = await verificarVersao((await r.json()) as VersaoAssinada, chaves);
    return d.versao === instalada ? (d.pacotes.cloudflare?.arquivos ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * Atualização completa: versão nova assinada → plano por SHA → baixa o pacote (tamanho e SHA-256 conferidos) e abre
 * só os arquivos que mudam (cada um conferido com a lista assinada) → um commit no main da cópia do site.
 */
export async function atualizarPeloGitHub(o: { gh: ApiGitHub; repo: string; baixar: (url: string) => Promise<Response>; chaves: string[]; instalada: string }) {
  const c = await consultarAtualizacao(() => o.baixar(ENDERECO_VERSAO), o.chaves, o.instalada);
  if (!c.nova) throw new Error(c.erro ?? "Não há versão nova para instalar.");
  const pacote = c.nova.pacotes.cloudflare;
  if (!pacote?.arquivos) throw new Error("Esta versão não traz o pacote para a Cloudflare.");
  const base = await listaDaInstalada(o.baixar, o.chaves, o.instalada);
  const lido = await lerRepositorio(o.gh, o.repo);
  // A versão escrita na cópia pode estar à frente da que está no ar (publicação anterior que falhou).
  const outrasBases: Record<string, string>[] = [];
  const shaVersao = lido.arvore.get("worker/versao.ts");
  if (shaVersao) {
    const blob = await o.gh("GET", `/repos/${o.repo}/git/blobs/${shaVersao}`);
    const naCopia = atob(String(blob.content).replace(/\s/g, "")).match(/"(\d+\.\d+\.\d+)"/)?.[1];
    if (naCopia && naCopia !== o.instalada && naCopia !== c.nova.versao) {
      const l = await listaDaInstalada(o.baixar, o.chaves, naCopia);
      if (l) outrasBases.push(l);
    }
  }
  const plano = planejarAtualizacao({ repo: lido.arvore, novo: pacote.arquivos, base, outrasBases });
  const mudar: Record<string, Uint8Array> = {};
  // package.json personalizado (nome e versão do site) com dependências novas no núcleo: mescla em vez de manter,
  // senão ele desencontra do pnpm-lock.yaml novo e a publicação da Cloudflare falha.
  const pj = "package.json";
  const shaPj = lido.arvore.get(pj);
  const mesclar = !!pacote.arquivos[pj] && !!shaPj && shaPj !== pacote.arquivos[pj] && plano.mantidos.includes(pj);
  if (plano.mudar.length || mesclar) {
    const r = await o.baixar(`${VERSOES}/v${c.nova.versao}/${pacote.arquivo}`);
    const zip = new Uint8Array(await r.arrayBuffer());
    if (!r.ok || zip.byteLength !== pacote.tamanho || (await sha256(zip)) !== pacote.sha256) throw new Error("O pacote baixado não confere com a versão assinada");
    const querer = new Set([...plano.mudar, ...(mesclar ? [pj] : [])]);
    const abertos = unzipSync(zip, { filter: (f) => querer.has(f.name) });
    for (const caminho of querer) {
      const b = abertos[caminho];
      if (!b || (await blobSha(b)) !== pacote.arquivos[caminho]) throw new Error(`O arquivo ${caminho} do pacote não confere`);
      mudar[caminho] = b;
    }
    if (mesclar) {
      const blob = await o.gh("GET", `/repos/${o.repo}/git/blobs/${shaPj}`);
      const doSite = new TextDecoder().decode(Uint8Array.from(atob(String(blob.content).replace(/\s/g, "")), (ch) => ch.charCodeAt(0)));
      const junto = mesclarPackageJson(doSite, new TextDecoder().decode(mudar[pj]!));
      if (junto === null)
        throw new Error("O package.json deste site tem dependências próprias que o Wolf Press não conhece. Atualize pelo Terminal (git merge do núcleo e pnpm install).");
      if (junto === doSite) delete mudar[pj];
      else {
        mudar[pj] = new TextEncoder().encode(junto);
        plano.mantidos.splice(plano.mantidos.indexOf(pj), 1);
      }
    }
  }
  const g = await gravarNoGitHub(o.gh, o.repo, lido.commit, mudar, plano.apagar, `Wolf Press ${c.nova.versao}`);
  return { versao: c.nova.versao, ...g, mantidos: plano.mantidos };
}
