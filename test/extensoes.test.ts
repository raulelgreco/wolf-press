import { describe, expect, it } from "vitest";
import { aplicarTextos, DICT_NEUTRO } from "../app/i18n";

describe("textos do núcleo e das extensões", () => {
  it("sem extensão, os textos são neutros nos 4 idiomas", () => {
    expect(DICT_NEUTRO.pt.noticias).toBe("Notícias");
    expect(DICT_NEUTRO.pt.todasNoticias).toBe("Todas as notícias");
    expect(DICT_NEUTRO.en.noticias).toBe("News");
    expect(DICT_NEUTRO.it.noticias).toBe("Notizie");
    expect(DICT_NEUTRO.es.noticias).toBe("Noticias");
    expect(DICT_NEUTRO.pt.legendaFotoSobre).toBe("");
    const tudo = JSON.stringify(Object.values(DICT_NEUTRO).map((d) => Object.values(d).filter((v) => typeof v === "string")));
    expect(tudo).not.toMatch(/reflex|riflessi|raul|greco/i);
  });

  it("a extensão troca só os textos que traz", () => {
    const d = aplicarTextos(DICT_NEUTRO, [{ textos: { pt: { noticias: "Crônicas" }, en: { gostou: "Liked it?" } } }]);
    expect(d.pt.noticias).toBe("Crônicas");
    expect(d.pt.todasNoticias).toBe("Todas as notícias");
    expect(d.en.gostou).toBe("Liked it?");
    expect(d.en.noticias).toBe("News");
    expect(DICT_NEUTRO.pt.noticias).toBe("Notícias");
  });
});

describe("tipos de página e desenhos das extensões", () => {
  const nomes = { pt: "Obras", en: "Works", it: "Opere", es: "Obras" };
  const obras = { id: "teste-obras", nome: nomes, descricao: nomes, itens: { nome: nomes, campos: { image: nomes, arquivo: nomes }, paginaPropria: true }, modelos: [{ id: "vitrine", nome: nomes }], traduzir: ["title", "body"] };

  it("os tipos de extensoes/tipos.ts entram no registro (no núcleo a lista é vazia)", async () => {
    const { TIPOS_EXTRA } = await import("../extensoes/tipos");
    const { tipoDe } = await import("../app/tipos");
    for (const t of TIPOS_EXTRA) expect(tipoDe(t.id), t.id).toBeTruthy();
  });

  it("juntarTipos acrescenta os tipos da extensão e nunca troca um do núcleo", async () => {
    const { juntarTipos, TIPOS_PAGINA } = await import("../app/tipos");
    const falso = { ...obras, id: "equipe" };
    const r = juntarTipos(TIPOS_PAGINA, [obras, falso]);
    expect(r.at(-1)).toBe(obras);
    expect(r.length).toBe(TIPOS_PAGINA.length + 1);
    expect(r.find((t) => t.id === "equipe")).toBe(TIPOS_PAGINA.find((t) => t.id === "equipe"));
  });

  it("camposTraduzidos: lista do núcleo, a do tipo da extensão, ou título, subtítulo e texto", async () => {
    const { camposTraduzidos } = await import("../worker/traducao");
    const { TIPOS_PAGINA } = await import("../app/tipos");
    expect(camposTraduzidos("clientes")).toEqual(["title"]);
    expect(camposTraduzidos("teste-obras", [...TIPOS_PAGINA, obras])).toEqual(["title", "body"]);
    expect(camposTraduzidos("teste-obras", [...TIPOS_PAGINA, { ...obras, traduzir: undefined }])).toEqual(["title", "subtitle", "body"]);
    expect(camposTraduzidos("nao-existe")).toEqual([]);
  });

  it("juntarModelos: o desenho da extensão entra e pode trocar o do núcleo", async () => {
    const { juntarModelos } = await import("../app/routes/pagina");
    const Vitrine = () => null;
    const Grade = () => null;
    const nucleo = { "equipe/grade": async () => ({ default: () => null }) };
    const m = juntarModelos(nucleo, { "obras/vitrine": Vitrine, "equipe/grade": Grade });
    expect((await m["obras/vitrine"]!()).default).toBe(Vitrine);
    expect((await m["equipe/grade"]!()).default).toBe(Grade);
    expect(Object.keys(juntarModelos(nucleo, undefined))).toEqual(["equipe/grade"]);
  });
});
