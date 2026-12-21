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
