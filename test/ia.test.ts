// IA do site: resposta da revisão ortográfica conferida contra o texto; sem chave, nada quebra.
import { SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { blocosParaRevisar, sugestoesValidas } from "../worker/ia";

const html = '<h2 data-p="0">Título</h2><p data-p="1">As plataformas tem um dever de cuidado.</p><p data-p="2">O dever o dever.</p>';
const api = (path: string, init: RequestInit = {}) => SELF.fetch(`https://site.test/api${path}`, { ...init, headers: { origin: "https://site.test", "content-type": "application/json", ...init.headers } });

describe("revisão ortográfica (IA)", () => {
  it("guarda só trechos que existem uma vez e mudam algo", () => {
    const r = `Aqui está: [{"p":1,"trecho":"tem um","sugestao":"têm um","motivo":"concordância"},{"p":1,"trecho":"inexistente","sugestao":"x"},{"p":2,"trecho":"dever","sugestao":"Dever"},{"p":1,"trecho":"cuidado","sugestao":"cuidado"},{"p":9,"trecho":"a","sugestao":"b"}]`;
    expect(sugestoesValidas(html, r)).toEqual([{ p: 1, inicio: 15, fim: 21, trecho: "tem um", sugestao: "têm um", motivo: "concordância" }]);
    expect(sugestoesValidas(html, "sem json")).toEqual([]);
    expect(sugestoesValidas(html, "[{quebrado")).toEqual([]);
  });
  it("monta os parágrafos numerados para a IA", () => {
    expect(blocosParaRevisar(html)).toEqual(["[0] Título\n[1] As plataformas tem um dever de cuidado.\n[2] O dever o dever.\n"]);
    expect(blocosParaRevisar(html, 30).length).toBe(3);
  });
  it("assistente sem chave de IA: avisa e não responde", async () => {
    expect(await (await api("/assistente")).json()).toEqual({ ia: false });
    const r = await api("/assistente", { method: "POST", body: JSON.stringify({ falas: [{ de: "pessoa", texto: "Oi" }] }) });
    expect(r.status).toBe(502);
  });
});
