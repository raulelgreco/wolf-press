import { env, SELF } from "cloudflare:test";
import { strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { paresFracos } from "../app/admin/contraste";
import { abrirZip, lerZipTema, zipDoTema, type TemaJson } from "../worker/temas";
import { CONFIG_PADRAO, type Config } from "../worker/config";

const ORIGIN = "https://site.test";
const api = (path: string, init: RequestInit = {}) =>
  SELF.fetch(`${ORIGIN}/api${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "1.1.2.1", ...init.headers },
  });
async function login() {
  const r = await api("/auth/login", { method: "POST", body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }) });
  expect(r.status).toBe(200);
  return (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0]);
const TEMA: TemaJson = {
  formato: 1,
  nome: "Tema de teste",
  autor: "Agenzia",
  versao: "1.0",
  descricao: "Para os testes",
  cores: { ...CONFIG_PADRAO.aparencia.cores, mar: "#123456" },
  fontes: { titulos: "Fonte Teste", texto: "georgia", marca: "bricolage" },
  fundo: { modo: "repetir" },
};
const zip = (arquivos: Record<string, Uint8Array>) => zipSync(arquivos) as Uint8Array<ArrayBuffer>;
const json = (d: unknown) => strToU8(JSON.stringify(d));

describe("lerZipTema", () => {
  it("lê tema.json, prévia e fundo", () => {
    const r = lerZipTema(zip({ "tema.json": json(TEMA), "previa.png": PNG, "fundo.png": PNG }));
    if ("erro" in r) throw new Error(r.erro);
    expect(r.tema.nome).toBe("Tema de teste");
    expect(r.previa?.length).toBe(PNG.length);
    expect(r.fundo?.length).toBe(PNG.length);
  });
  it("recusa arquivo a mais, caminho com pasta, SVG e imagem falsa", () => {
    expect(lerZipTema(zip({ "tema.json": json(TEMA), "estilo.css": strToU8("body{}") }))).toEqual({ erro: expect.stringContaining("estilo.css") });
    expect(lerZipTema(zip({ "../tema.json": json(TEMA) }))).toHaveProperty("erro");
    expect(lerZipTema(zip({ "tema.json": json(TEMA), "fundo.svg": strToU8("<svg/>") }))).toHaveProperty("erro");
    expect(lerZipTema(zip({ "tema.json": json(TEMA), "previa.png": strToU8("<html>") }))).toHaveProperty("erro");
    expect(lerZipTema(strToU8("não é zip"))).toHaveProperty("erro");
  });
  it("recusa cor fora de #rrggbb e tema sem nome, dizendo o campo", () => {
    const r = lerZipTema(zip({ "tema.json": json({ ...TEMA, cores: { ...TEMA.cores, lima: "red" } }) }));
    expect(r).toEqual({ erro: expect.stringContaining("cores.lima") });
    expect(lerZipTema(zip({ "tema.json": json({ ...TEMA, nome: "" }) }))).toHaveProperty("erro");
  });
  it("recusa zip que abre grande demais", () => {
    const grande = new Uint8Array(11 * 1024 * 1024);
    expect(lerZipTema(zip({ "tema.json": json(TEMA), "fundo.png": grande }))).toEqual({ erro: expect.stringContaining("grande") });
  });
  it("recusa entrada sem compressão que declara tamanho menor que o real", () => {
    // Zip forjado: o arquivo tem 4 KB, mas o índice do zip diz 1 byte. Sem a conferência,
    // várias entradas assim apontando para o mesmo trecho estouram a memória do Worker.
    const z = zipSync({ "tema.json": new Uint8Array(4096) }, { level: 0 }) as Uint8Array<ArrayBuffer>;
    const dv = new DataView(z.buffer);
    let i = z.length - 22;
    while (dv.getUint32(i, true) !== 0x02014b50) i--;
    dv.setUint32(i + 24, 1, true);
    expect(() => abrirZip(z, () => true)).toThrow(/zip/i);
  });

  it("ida e volta: zipDoTema → lerZipTema", () => {
    const r = lerZipTema(zipDoTema(TEMA, PNG, undefined));
    if ("erro" in r) throw new Error(r.erro);
    expect(r.tema).toEqual(TEMA);
    expect(r.previa?.length).toBe(PNG.length);
    expect(r.fundo).toBeUndefined();
  });
});

describe("temas prontos", () => {
  it("os três passam no aviso de contraste do painel", async () => {
    const { results } = await env.DB.prepare("SELECT nome, dados FROM temas WHERE origem = 'pronto' ORDER BY nome").all<{ nome: string; dados: string }>();
    expect(results.length).toBe(3);
    for (const t of results) expect([t.nome, paresFracos((JSON.parse(t.dados) as TemaJson).cores)]).toEqual([t.nome, []]);
  });
});

describe("temas pelo painel", () => {
  it("envia, ativa (guardando o visual anterior), exporta e não apaga o ativo", async () => {
    const cookie = await login();
    const antes = (await (await api("/admin/config", { headers: { cookie } })).json()) as Config;
    const envio = await SELF.fetch(`${ORIGIN}/api/admin/temas`, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "cf-connecting-ip": "1.1.2.1", "content-type": "application/zip" },
      body: zip({ "tema.json": json(TEMA), "previa.png": PNG, "fundo.png": PNG }),
    });
    expect(envio.status).toBe(201);
    const { id } = (await envio.json()) as { id: string };
    const lista = (await (await api("/admin/temas", { headers: { cookie } })).json()) as { temas: { id: string; nome: string; previa: string | null }[]; ativo: string | null };
    expect(lista.temas.map((t) => t.nome)).toContain("Tema de teste");
    expect(lista.ativo).toBeNull();

    expect((await api(`/admin/temas/${id}/ativar`, { method: "POST", headers: { cookie } })).status).toBe(200);
    const depois = (await (await api("/admin/config", { headers: { cookie } })).json()) as Config;
    expect(depois.aparencia.cores.mar).toBe("#123456");
    expect(depois.aparencia.fontes).toEqual({ titulos: "g:fonte-teste", texto: "georgia", marca: "bricolage" });
    expect(depois.aparencia.fundo.modo).toBe("repetir");
    expect(depois.aparencia.fundo.imagem).toMatch(/^[0-9a-f-]{36}$/);
    expect(depois.aparencia.tema).toBe(id);
    // identidade do site intocada
    expect(depois.aparencia.logo).toEqual(antes.aparencia.logo);
    expect(depois.aparencia.emblema).toBe(antes.aparencia.emblema);
    expect(depois.aparencia.icone).toBe(antes.aparencia.icone);
    expect(depois.aparencia.mascote).toBe(antes.aparencia.mascote);
    // o visual anterior virou um tema
    const l2 = (await (await api("/admin/temas", { headers: { cookie } })).json()) as { temas: { id: string; nome: string; origem: string; dados: { cores: Config["aparencia"]["cores"] } }[]; ativo: string };
    const anterior = l2.temas.find((t) => t.origem === "anterior");
    expect(anterior?.nome).toMatch(/^Visual anterior/);
    expect(anterior?.dados.cores).toEqual(antes.aparencia.cores);
    expect(l2.ativo).toBe(id);

    // imagens do tema contam como em uso na Mídia
    const midia = (await (await api("/admin/media", { headers: { cookie } })).json()) as { id: string; uso: number }[];
    expect(midia.find((m) => m.id === depois.aparencia.fundo.imagem)?.uso).toBeGreaterThan(0);

    const ex = await api(`/admin/temas/${id}/zip`, { headers: { cookie } });
    expect(ex.headers.get("content-type")).toBe("application/zip");
    expect(ex.headers.get("content-disposition")).toContain("attachment");
    const r = lerZipTema(new Uint8Array(await ex.arrayBuffer()));
    if ("erro" in r) throw new Error(r.erro);
    expect(r.tema.fontes.titulos).toBe("Fonte Teste");
    const atual = unzipSync(new Uint8Array(await (await api("/admin/temas/atual/zip", { headers: { cookie } })).arrayBuffer()));
    expect(Object.keys(atual).sort()).toEqual(["fundo.png", "tema.json"]);

    expect((await api(`/admin/temas/${id}`, { method: "DELETE", headers: { cookie } })).status).toBe(409);
    // mexer à mão nas cores deixa o visual "feito à mão": nenhum tema fica marcado como ativo
    const cfgAtivo = (await (await api("/admin/config", { headers: { cookie } })).json()) as Config;
    // salvar sem mudar nada mantém o tema ativo
    expect((await api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify(cfgAtivo.aparencia) })).status).toBe(200);
    expect(((await (await api("/admin/temas", { headers: { cookie } })).json()) as { ativo: string | null }).ativo).toBe(id);
    const mexido = { ...cfgAtivo.aparencia, cores: { ...cfgAtivo.aparencia.cores, mar: "#0a0b0c" } };
    expect((await api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify(mexido) })).status).toBe(200);
    expect(((await (await api("/admin/temas", { headers: { cookie } })).json()) as { ativo: string | null }).ativo).toBeNull();
    // o painel ainda guarda o número do tema antigo: salvar de novo não o traz de volta
    expect((await api("/admin/config/aparencia", { method: "PUT", headers: { cookie }, body: JSON.stringify(mexido) })).status).toBe(200);
    expect(((await (await api("/admin/temas", { headers: { cookie } })).json()) as { ativo: string | null }).ativo).toBeNull();
    expect((await api(`/admin/temas/${anterior!.id}/ativar`, { method: "POST", headers: { cookie } })).status).toBe(200);
    const volta = (await (await api("/admin/config", { headers: { cookie } })).json()) as Config;
    expect(volta.aparencia.cores).toEqual(antes.aparencia.cores);
    expect(volta.aparencia.fontes).toEqual(antes.aparencia.fontes);
    expect((await api(`/admin/temas/${id}`, { method: "DELETE", headers: { cookie } })).status).toBe(200);
  });

  it("fonte que não existe no catálogo: 400 e nada muda", async () => {
    const cookie = await login();
    const antes = (await (await api("/admin/config", { headers: { cookie } })).json()) as Config;
    const envio = await SELF.fetch(`${ORIGIN}/api/admin/temas`, {
      method: "POST",
      headers: { cookie, origin: ORIGIN, "cf-connecting-ip": "1.1.2.1", "content-type": "application/zip" },
      body: zip({ "tema.json": json({ ...TEMA, nome: "Sem fonte", fontes: { ...TEMA.fontes, titulos: "Fonte Inventada" } }) }),
    });
    const { id } = (await envio.json()) as { id: string };
    const r = await api(`/admin/temas/${id}/ativar`, { method: "POST", headers: { cookie } });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { erro: string }).erro).toContain("Fonte Inventada");
    expect(((await (await api("/admin/config", { headers: { cookie } })).json()) as Config).aparencia).toEqual(antes.aparencia);
  });
});
