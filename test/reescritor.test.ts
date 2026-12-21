import { describe, expect, it } from "vitest";
import { ReescritorHtml } from "../node/html";

// O reescritor do Node tem que dar o mesmo resultado que o HTMLRewriter da Cloudflare nas regras de worker/seo.ts.
const PAGINA = `<!DOCTYPE html><html lang="pt-BR"><head><meta charSet="utf-8"/><link rel="icon" href="/favicon.svg" type="image/svg+xml"/><link rel="stylesheet" href="/a.css"/></head><body><div class="x">oi &amp; até</div><script>window.a = {"b":"<\\/script>"};</script><script type="module" async="">import "/m.js";</script></body></html>`;

function regras(R: typeof HTMLRewriter | typeof ReescritorHtml, comFaixa: boolean, icone: "sistema" | "midia") {
  return new R()
    .on("html", { element: (e) => void e.setAttribute("lang", "en") })
    .on("head", { element: (e) => void e.append(`<style data-aparencia>:root{--c:#123456}</style><title>T &amp; "x"</title>`, { html: true }) })
    .on("script", { element: (e) => void e.setAttribute("nonce", "N0nce+/=") })
    .on("body", { element: (e) => void (comFaixa && e.append(`<div id="faixa">prévia</div>`, { html: true })) })
    .on('link[rel="icon"]', {
      element: (e) => {
        if (icone === "sistema") {
          e.setAttribute("href", "/wolf-press-64.png");
          e.setAttribute("type", "image/png");
        } else {
          e.setAttribute("href", "/api/media/abc");
          e.removeAttribute("type");
        }
      },
    });
}

describe("reescritor de HTML do Node", () => {
  for (const [faixa, icone] of [[true, "sistema"], [false, "midia"]] as const)
    it(`igual ao da Cloudflare (faixa ${faixa}, ícone ${icone})`, async () => {
      const resp = () => new Response(PAGINA, { headers: { "content-type": "text/html; charset=utf-8" } });
      const cf = await regras(HTMLRewriter, faixa, icone).transform(resp()).text();
      const node = await (regras(ReescritorHtml, faixa, icone) as unknown as ReescritorHtml).transform(resp()).text();
      expect(node).toBe(cf);
    });
});
