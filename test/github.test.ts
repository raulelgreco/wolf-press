import { describe, expect, it } from "vitest";
import { blobSha, planejarAtualizacao } from "../worker/github";

const t = (s: string) => new TextEncoder().encode(s);

describe("atualização pela cópia no GitHub — plano", () => {
  it("SHA-1 de blob igual ao do git", async () => {
    // git hash-object de "oi\n"
    expect(await blobSha(t("oi\n"))).toBe("c09fc3cf1b3b73ae5210ed9a224034a409287dd4");
    expect(await blobSha(t(""))).toBe("e69de29bb2d1d6434b8b29ae775ad8c2e48c5391");
  });

  it("muda o que o núcleo mudou, apaga o que o núcleo tirou, mantém personalização e arquivos protegidos", () => {
    const base = { "a.ts": "a1", "b.ts": "b1", "velho.ts": "v", "velho-mexido.ts": "vm", "public/favicon.svg": "f1", "wrangler.jsonc": "w1" };
    const novo = { "a.ts": "a2", "b.ts": "b2", "novo.ts": "n", "public/favicon.svg": "f2", "wrangler.jsonc": "w2", "igual.ts": "i" };
    const repo = new Map([
      ["a.ts", "a1"], // igual à base: atualiza
      ["b.ts", "b-do-site"], // o site mexeu: mantém
      ["velho.ts", "v"], // o núcleo tirou e o site não mexeu: apaga
      ["velho-mexido.ts", "outro"], // o núcleo tirou mas o site mexeu: mantém
      ["public/favicon.svg", "lobo-do-raul"], // personalizado: mantém
      ["wrangler.jsonc", "w-do-site"], // sempre do site
      ["extensoes/raul/index.tsx", "x"], // do site: nunca tocar
      ["igual.ts", "i"], // já igual: fora do plano
    ]);
    const p = planejarAtualizacao({ repo, novo, base });
    expect(p.mudar.sort()).toEqual(["a.ts", "novo.ts"]);
    expect(p.apagar).toEqual(["velho.ts"]);
    expect(p.mantidos.sort()).toEqual(["b.ts", "public/favicon.svg", "velho-mexido.ts"]);
  });

  it("publicação anterior que falhou: arquivo igual a qualquer versão conhecida não é personalização", () => {
    // Instalada (no ar) = 1.0.0, mas a cópia já recebeu a 1.0.1 (que não chegou a publicar).
    const base = { "a.ts": "a0", "b.ts": "b0" };
    const naCopia = { "a.ts": "a1", "b.ts": "b1" };
    const novo = { "a.ts": "a2", "b.ts": "b2" };
    const repo = new Map([["a.ts", "a1"], ["b.ts", "b-do-site"]]);
    const p = planejarAtualizacao({ repo, novo, base, outrasBases: [naCopia] });
    expect(p.mudar).toEqual(["a.ts"]);
    expect(p.mantidos).toEqual(["b.ts"]);
  });

  it("sem base (primeira vez): não toca nos arquivos que costumam ser do site e não apaga nada", () => {
    const novo = { "a.ts": "a2", "package.json": "p", "README.md": "r", "public/favicon.svg": "f", "extensoes/x/index.tsx": "e" };
    const p = planejarAtualizacao({ repo: new Map([["a.ts", "a1"], ["package.json", "p-site"]]), novo, base: null });
    expect(p).toEqual({ mudar: ["a.ts"], apagar: [], mantidos: ["package.json"] });
  });

  it("extensoes/tipos.ts: criado se o site ainda não tem, nunca trocado depois", () => {
    const novo = { "extensoes/tipos.ts": "t2" };
    expect(planejarAtualizacao({ repo: new Map(), novo, base: null }).mudar).toEqual(["extensoes/tipos.ts"]);
    expect(planejarAtualizacao({ repo: new Map([["extensoes/tipos.ts", "t-site"]]), novo, base: { "extensoes/tipos.ts": "t1" } })).toEqual({ mudar: [], apagar: [], mantidos: [] });
  });
});

describe("atualização pela cópia no GitHub — gravação", () => {
  function githubFalso() {
    const chamadas: { metodo: string; caminho: string; corpo?: any }[] = [];
    let head = "c0";
    const gh = async (metodo: string, caminho: string, corpo?: unknown): Promise<any> => {
      chamadas.push({ metodo, caminho, corpo });
      if (metodo === "GET" && caminho === "/repos/dono/site/git/ref/heads/main") return { object: { sha: head } };
      if (metodo === "GET" && caminho.startsWith("/repos/dono/site/git/commits/")) return { tree: { sha: `arvore-de-${caminho.split("/").pop()}` } };
      if (metodo === "GET" && caminho.startsWith("/repos/dono/site/git/trees/"))
        return { truncated: false, tree: [{ path: "a.ts", type: "blob", sha: "s1" }, { path: "pasta", type: "tree", sha: "t" }] };
      if (metodo === "POST" && caminho.endsWith("/git/blobs")) return { sha: "blob-novo" };
      if (metodo === "POST" && caminho.endsWith("/git/trees")) return { sha: "arvore-nova" };
      if (metodo === "POST" && caminho.endsWith("/git/commits")) return { sha: "c1" };
      if (metodo === "PATCH" && caminho.endsWith("/git/refs/heads/main")) {
        head = (corpo as { sha: string }).sha;
        return {};
      }
      throw new Error(`inesperado: ${metodo} ${caminho}`);
    };
    return { gh, chamadas, head: () => head };
  }

  it("lê a árvore do main (só arquivos)", async () => {
    const { lerRepositorio } = await import("../worker/github");
    const f = githubFalso();
    const r = await lerRepositorio(f.gh, "dono/site");
    expect(r.commit).toBe("c0");
    expect([...r.arvore]).toEqual([["a.ts", "s1"]]);
  });

  it("grava texto direto na árvore, binário como blob, apaga com sha null, e move o main", async () => {
    const { gravarNoGitHub } = await import("../worker/github");
    const f = githubFalso();
    const r = await gravarNoGitHub(f.gh, "dono/site", "c0", { "a.ts": t("novo"), "img.webp": new Uint8Array([0xff, 0xfe, 0x00, 0x81]) }, ["velho.ts"], "Wolf Press 1.0.1");
    expect(r).toEqual({ anterior: "c0", novo: "c1" });
    const arvore = f.chamadas.find((c) => c.caminho.endsWith("/git/trees") && c.metodo === "POST")!.corpo;
    expect(arvore.base_tree).toBe("arvore-de-c0");
    expect(arvore.tree).toEqual([
      { path: "a.ts", mode: "100644", type: "blob", content: "novo" },
      { path: "img.webp", mode: "100644", type: "blob", sha: "blob-novo" },
      { path: "velho.ts", mode: "100644", type: "blob", sha: null },
    ]);
    expect(f.chamadas.find((c) => c.caminho.endsWith("/git/commits"))!.corpo).toEqual({ message: "Wolf Press 1.0.1", tree: "arvore-nova", parents: ["c0"] });
    expect(f.head()).toBe("c1");
  });

  it("recusa gravar se o main mudou desde a leitura (outra pessoa mexeu)", async () => {
    const { gravarNoGitHub } = await import("../worker/github");
    const f = githubFalso();
    await expect(gravarNoGitHub(f.gh, "dono/site", "outro", { a: t("x") }, [], "m")).rejects.toThrow(/mudou/);
  });

  it("voltar: commit novo com a árvore da versão anterior", async () => {
    const { voltarNoGitHub } = await import("../worker/github");
    const f = githubFalso();
    await voltarNoGitHub(f.gh, "dono/site", "c-antigo", "Voltar para 1.0.0");
    expect(f.chamadas.find((c) => c.caminho.endsWith("/git/commits"))!.corpo).toEqual({ message: "Voltar para 1.0.0", tree: "arvore-de-c-antigo", parents: ["c0"] });
  });
});

describe("versão instalada", () => {
  // Só no núcleo: um site pode personalizar o package.json, que a atualização não troca.
  it("o arquivo da versão bate com o package.json do núcleo", async () => {
    const { VERSAO_INSTALADA } = await import("../worker/versao");
    const { version, name } = await import("../package.json");
    if (name === "wolf-press") expect(VERSAO_INSTALADA).toBe(version);
  });
});

describe("package.json na atualização", () => {
  const nucleo = JSON.stringify({ name: "wolf-press", version: "1.0.2", private: true, scripts: { build: "x" }, dependencies: { fflate: "^0.8.4", hono: "^4" } }, null, 2);
  it("dependências e comandos do núcleo; nome e versão do site", async () => {
    const { mesclarPackageJson } = await import("../worker/github");
    const site = JSON.stringify({ name: "raul-site", version: "0.9.0", private: true, scripts: { build: "velho" }, dependencies: { fflate: "0.8.2", hono: "^4" } });
    const m = JSON.parse(mesclarPackageJson(site, nucleo)!);
    expect(m).toEqual({ name: "raul-site", version: "0.9.0", private: true, scripts: { build: "x" }, dependencies: { fflate: "^0.8.4", hono: "^4" } });
    expect(Object.keys(m)[0]).toBe("name");
  });
  it("site com dependência própria: null (a atualização para em vez de quebrar a publicação)", async () => {
    const { mesclarPackageJson } = await import("../worker/github");
    const site = JSON.stringify({ name: "s", version: "1", dependencies: { fflate: "0.8.2", "lib-do-site": "1" } });
    expect(mesclarPackageJson(site, nucleo)).toBeNull();
    expect(mesclarPackageJson("não é json", nucleo)).toBeNull();
  });
});
