import { describe, expect, it } from "vitest";
import { IDIOMAS, TEXTOS, idiomaInicial } from "../app/admin/textos";

describe("painel: idiomas", () => {
  it("todo idioma tem as mesmas chaves e nenhuma vazia", () => {
    const chaves = Object.keys(TEXTOS.pt).sort();
    for (const i of IDIOMAS) {
      expect(Object.keys(TEXTOS[i]).sort()).toEqual(chaves);
      for (const [k, v] of Object.entries(TEXTOS[i])) {
        expect(["string", "function"], `${i}.${k} faltando`).toContain(typeof v);
        if (typeof v === "string") expect(v.trim(), `${i}.${k}`).not.toBe("");
      }
    }
  });
  it("idioma inicial: salvo válido, senão navegador, senão pt", () => {
    expect(idiomaInicial("it", ["en-US"])).toBe("it");
    expect(idiomaInicial("fr", ["es-AR", "en"])).toBe("es");
    expect(idiomaInicial(null, ["de-DE"])).toBe("pt");
    expect(idiomaInicial("<lixo>", [])).toBe("pt");
  });
});

import { hrefDe, lerRota } from "../app/admin/menu";
describe("painel: rotas", () => {
  it("ida e volta, e endereço desconhecido cai no Painel", () => {
    for (const h of ["#/materias/editar/abc-123", "#/paginas", "#/paginas/nova", "#/paginas/editar/p1", "#/itens/p1", "#/itens/p1/novo", "#/itens/p1/x9", "#/configuracoes/ia", "#/painel/estatisticas", "#/aparencia/menus"])
      expect(hrefDe(lerRota(h))).toBe(h);
    expect(lerRota("#/itens")).toEqual({ tela: "painel" });
    expect(lerRota("#/palestra/novo")).toEqual({ tela: "painel" });
    expect(lerRota("")).toEqual({ tela: "painel" });
    expect(lerRota("#/nada/x")).toEqual({ tela: "painel" });
    expect(lerRota("#/paginas/inexistente")).toEqual({ tela: "painel" });
    expect(lerRota("#/materias/editar")).toEqual({ tela: "materias" });
    expect(lerRota("#/materias/editar/%zz")).toEqual({ tela: "painel" });
    expect(lerRota("#/constructor")).toEqual({ tela: "painel" });
    expect(lerRota("#/toString/x")).toEqual({ tela: "painel" });
  });
});

import { contraste, paresFracos } from "../app/admin/contraste";
describe("painel: contraste", () => {
  it("preto/branco 21, iguais 1, par fraco aparece", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contraste("#418e8e", "#418e8e")).toBe(1);
    const cores = { papel: "#fafbf0", creme: "#e9ebbf", terra: "#5a4e3c", terraEscura: "#3b3327", mar: "#418e8e", marEscuro: "#2d6969", lima: "#c4d428", limaClara: "#d8e472" };
    expect(paresFracos(cores)).toEqual([]);
    expect(paresFracos({ ...cores, papel: "#8a8a8a" }).map((p) => p.par.join("/"))).toContain("terra/papel");
  });
});
