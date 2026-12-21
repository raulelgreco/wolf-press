import { env, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { familiaCss, fontFaces, type FonteInstalada } from "../app/fontes";
import { arquivosDaFonte, ehWoff2 } from "../worker/fontes";
import { CONFIG_PADRAO } from "../worker/config";

const ORIGIN = "https://site.test";
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "1.1.1.9", ...init.headers },
  });
async function login() {
  const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }) });
  expect(r.status).toBe(200);
  return (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

const url = (id: string, arq: string) => ({ url: { woff2: `https://cdn.jsdelivr.net/fontsource/fonts/${id}@5.3.1/${arq}` } });
const PLAYFAIR = {
  id: "playfair-display",
  family: "Playfair Display",
  category: "serif",
  subsets: ["cyrillic", "latin", "latin-ext", "vietnamese"],
  variants: {
    "400": {
      normal: { latin: url("playfair-display", "latin-400-normal.woff2"), "latin-ext": url("playfair-display", "latin-ext-400-normal.woff2"), cyrillic: url("playfair-display", "cyrillic-400-normal.woff2") },
      italic: { latin: url("playfair-display", "latin-400-italic.woff2") },
    },
    "500": { normal: { latin: url("playfair-display", "latin-500-normal.woff2") } },
    "700": { normal: { latin: url("playfair-display", "latin-700-normal.woff2") } },
  },
};

describe("arquivosDaFonte", () => {
  it("pega só latin e latin-ext, pesos 400/600/700 normais e 400 itálico que existirem", () => {
    expect(arquivosDaFonte(PLAYFAIR).map((a) => a.arquivo)).toEqual([
      "latin-400-normal.woff2",
      "latin-700-normal.woff2",
      "latin-400-italic.woff2",
      "latin-ext-400-normal.woff2",
    ]);
  });
  it("recusa endereço fora do jsDelivr ou nome estranho", () => {
    const ruim = { ...PLAYFAIR, variants: { "400": { normal: { latin: { url: { woff2: "https://mal.test/x.woff2" } } } } } };
    expect(arquivosDaFonte(ruim)).toEqual([]);
    const fuga = { ...PLAYFAIR, variants: { "400": { normal: { latin: url("playfair-display", "../x.woff2") } } } };
    expect(arquivosDaFonte(fuga)).toEqual([]);
  });
});

describe("ehWoff2", () => {
  it("confere a assinatura wOF2", () => {
    expect(ehWoff2(new TextEncoder().encode("wOF2xxxx"))).toBe(true);
    expect(ehWoff2(new TextEncoder().encode("<html>"))).toBe(false);
    expect(ehWoff2(new Uint8Array())).toBe(false);
  });
});

const INST: FonteInstalada[] = [
  { id: "playfair-display", familia: "Playfair Display", categoria: "serif", arquivos: [{ arquivo: "latin-400-normal.woff2", subset: "latin", peso: 400, estilo: "normal" }] },
];
describe("familiaCss e fontFaces", () => {
  it("chave embutida, fonte do Google instalada e fonte que sumiu", () => {
    expect(familiaCss("georgia", INST)).toBe("Georgia, serif");
    expect(familiaCss("g:playfair-display", INST)).toBe('"Playfair Display", Georgia, serif');
    expect(familiaCss("g:nao-existe", INST)).toBe("system-ui, sans-serif");
  });
  it("@font-face servido pelo próprio site, com troca rápida e faixa de letras", () => {
    const css = fontFaces(INST);
    expect(css).toContain('font-family:"Playfair Display"');
    expect(css).toContain("src:url(/api/fontes/playfair-display/latin-400-normal.woff2) format(\"woff2\")");
    expect(css).toContain("font-display:swap");
    expect(css).toContain("unicode-range:U+0000-00FF");
  });
});

describe("fontes do Google pelo painel", () => {
  it("lista o catálogo, instala, serve, usa na aparência e não apaga em uso", async () => {
    const cookie = await login();
    const cat = (await (await api("/admin/fontes/catalogo", { headers: { cookie } })).json()) as { id: string; familia: string }[];
    expect(cat.map((f) => f.id)).toContain("fonte-teste");
    // amostra para a busca do painel: passa pelo próprio site, só para quem está logado
    const am = await api("/admin/fontes/previa/fonte-teste", { headers: { cookie } });
    expect(am.status).toBe(200);
    expect(am.headers.get("content-type")).toBe("font/woff2");
    expect((await api("/admin/fontes/previa/nao-existe", { headers: { cookie } })).status).toBe(404);
    expect((await api("/admin/fontes/previa/fonte-teste")).status).toBe(401);
    expect((await api("/admin/fontes", { method: "POST", headers: { cookie }, body: JSON.stringify({ id: "nao-existe" }) })).status).toBe(404);
    // arquivo que não é woff2: nada fica gravado
    expect((await api("/admin/fontes", { method: "POST", headers: { cookie }, body: JSON.stringify({ id: "fonte-ruim" }) })).status).toBe(502);
    expect(await env.MEDIA.get("fontes/fonte-ruim/latin-400-normal.woff2")).toBeNull();
    // API do Fontsource respondendo lixo: erro claro, não 500.
    const caida = await api("/admin/fontes", { method: "POST", headers: { cookie }, body: JSON.stringify({ id: "fonte-caida" }) });
    expect(caida.status).toBe(502);
    expect((await api("/admin/fontes", { method: "POST", headers: { cookie }, body: JSON.stringify({ id: "fonte-teste" }) })).status).toBe(201);
    const lista = (await (await api("/admin/fontes", { headers: { cookie } })).json()) as FonteInstalada[];
    expect(lista.map((f) => [f.id, f.familia, f.arquivos.length])).toEqual([["fonte-teste", "Fonte Teste", 2]]);
    const arq = await SELF.fetch(`${ORIGIN}/api/fontes/fonte-teste/latin-400-normal.woff2`);
    expect(arq.status).toBe(200);
    expect(arq.headers.get("content-type")).toBe("font/woff2");
    expect(arq.headers.get("cache-control")).toContain("immutable");
    expect((await SELF.fetch(`${ORIGIN}/api/fontes/fonte-teste/..%2Fx.woff2`)).status).toBe(404);

    const put = (titulos: string) =>
      api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify({ ...CONFIG_PADRAO.aparencia, fontes: { ...CONFIG_PADRAO.aparencia.fontes, titulos } }) });
    expect((await put("g:nao-instalada")).status).toBe(400);
    expect((await put("g:fonte-teste")).status).toBe(200);
    const html = await (await SELF.fetch(`${ORIGIN}/`)).text();
    expect(html).toContain('font-family:"Fonte Teste"');
    expect(html).toContain('--font-display:"Fonte Teste", Georgia, serif');
    expect((await api("/admin/fontes/fonte-teste", { method: "DELETE", headers: { cookie } })).status).toBe(409);
    expect((await put("sistema")).status).toBe(200);
    expect((await api("/admin/fontes/fonte-teste", { method: "DELETE", headers: { cookie } })).status).toBe(200);
    expect(await env.MEDIA.get("fontes/fonte-teste/latin-400-normal.woff2")).toBeNull();
  });
});
