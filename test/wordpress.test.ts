import { SELF } from "cloudflare:test";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { paresFracos } from "../app/admin/contraste";
import { temaDoWordPress } from "../worker/wordpress";

const CAT = [
  { id: "inter", familia: "Inter", categoria: "sans-serif" },
  { id: "cardo", familia: "Cardo", categoria: "serif" },
];
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0]);
const TT4 = {
  version: 2,
  settings: {
    color: {
      palette: [
        { slug: "base", name: "Base", color: "#F9F9F9" },
        { slug: "base-2", name: "Base / Two", color: "#FFFFFF" },
        { slug: "contrast", name: "Contrast", color: "#111111" },
        { slug: "contrast-2", name: "Contrast / Two", color: "#636363" },
        { slug: "accent", name: "Accent", color: "#cfcabe" },
        { slug: "accent-2", name: "Accent / Two", color: "#c2a990" },
        { slug: "accent-3", name: "Accent / Three", color: "#d8613c" },
        { slug: "gradiente", name: "Gradiente", color: "linear-gradient(#fff,#000)" },
      ],
    },
    typography: {
      fontFamilies: [
        { fontFamily: '"Inter", sans-serif', name: "Inter", slug: "body" },
        { fontFamily: "Cardo", name: "Cardo", slug: "heading" },
        { fontFamily: "-apple-system, sans-serif", name: "System Sans-serif", slug: "system-sans-serif" },
      ],
    },
  },
  styles: {
    typography: { fontFamily: "var(--wp--preset--font-family--body)" },
    elements: { heading: { typography: { fontFamily: "var:preset|font-family|heading" } } },
    background: { backgroundImage: { url: "file:./assets/images/fundo.png" }, backgroundSize: "cover" },
  },
};
const json = (d: unknown) => strToU8(JSON.stringify(d));
const STYLE = strToU8("/*\nTheme Name: Twenty Twenty-Four\nAuthor: the WordPress team\nVersion: 1.2\n*/");

describe("temaDoWordPress", () => {
  it("cores pelos nomes do WordPress, fontes pelo catálogo, prévia e fundo de dentro do zip", () => {
    const r = temaDoWordPress(
      {
        "twentytwentyfour/theme.json": json(TT4),
        "twentytwentyfour/style.css": STYLE,
        "twentytwentyfour/screenshot.png": PNG,
        "twentytwentyfour/assets/images/fundo.png": PNG,
      },
      ["twentytwentyfour/templates/index.html", "twentytwentyfour/parts/header.html", "twentytwentyfour/functions.php"],
      CAT,
    );
    expect(r.tema.nome).toBe("Twenty Twenty-Four");
    expect(r.tema.autor).toBe("the WordPress team");
    expect(r.tema.cores.papel).toBe("#f9f9f9");
    expect(r.tema.cores.terraEscura).toBe("#111111");
    expect(r.tema.cores.terra).toBe("#636363");
    expect(r.tema.cores.creme).toBe("#ffffff");
    expect(r.tema.cores.mar).toBe("#cfcabe");
    expect(r.tema.cores.lima).toBe("#c2a990");
    expect(Object.values(r.tema.cores).every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
    expect(r.tema.fontes).toEqual({ titulos: "Cardo", texto: "Inter", marca: "Cardo" });
    expect(r.previa?.length).toBe(PNG.length);
    expect(r.fundoArquivo).toBe("twentytwentyfour/assets/images/fundo.png");
    expect(r.tema.fundo).toEqual({ modo: "cobrir" });
    expect(r.relatorio.fora).toEqual(expect.arrayContaining(["gradiente", "accent-3", "templates", "parts", "functions.php"]));
  });

  it("só o theme.json, sem paleta: completa as cores e cai na fonte do sistema", () => {
    const r = temaDoWordPress({ "theme.json": json({ version: 2, settings: { typography: { fontFamilies: [{ fontFamily: "Fonte Que Nao Existe", slug: "x" }] } } }) }, [], CAT);
    expect(r.tema.nome).toBe("Tema do WordPress");
    expect(Object.values(r.tema.cores).every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
    expect(paresFracos(r.tema.cores)).toEqual([]);
    expect(r.tema.fontes).toEqual({ titulos: "sistema", texto: "sistema", marca: "bricolage" });
    expect(r.relatorio.fora).toContain("Fonte Que Nao Existe");
  });

  it("cor em var() ou rgb() fica de fora; #rgb vira #rrggbb", () => {
    const tj = { version: 2, settings: { color: { palette: [{ slug: "base", color: "#fff" }, { slug: "contrast", color: "var(--x)" }, { slug: "primary", color: "rgb(1,2,3)" }] } } };
    const r = temaDoWordPress({ "theme.json": json(tj) }, [], CAT);
    expect(r.tema.cores.papel).toBe("#ffffff");
    expect(r.relatorio.fora).toEqual(expect.arrayContaining(["contrast", "primary"]));
  });

  it("theme.json que não é JSON: erro claro", () => {
    expect(() => temaDoWordPress({ "theme.json": strToU8("{oi") }, [], CAT)).toThrow(/theme.json/);
  });
});

describe("enviar tema do WordPress pelo painel", () => {
  it("zip do WordPress vira tema com o relatório", async () => {
    const login = await SELF.fetch("https://site.test/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://site.test", "cf-connecting-ip": "1.1.3.1" },
      body: JSON.stringify({ email: "admin@teste.dev", password: "senha-de-teste-123" }),
    });
    const cookie = (login.headers.get("set-cookie") ?? "").split(";")[0]!;
    const corpo = zipSync({ "tt4/theme.json": json(TT4), "tt4/style.css": STYLE, "tt4/screenshot.png": PNG, "tt4/assets/images/fundo.png": PNG, "tt4/templates/index.html": strToU8("<!-- wp:x /-->") });
    const r = await SELF.fetch("https://site.test/api/admin/temas", {
      method: "POST",
      headers: { cookie, origin: "https://site.test", "cf-connecting-ip": "1.1.3.1", "content-type": "application/zip" },
      body: corpo as Uint8Array<ArrayBuffer>,
    });
    expect(r.status).toBe(201);
    const d = (await r.json()) as { id: string; relatorio: { fora: string[] } };
    expect(d.relatorio.fora).toContain("templates");
    const lista = (await (await SELF.fetch("https://site.test/api/admin/temas", { headers: { cookie } })).json()) as { temas: { id: string; origem: string; previa: string | null; fundo: string | null }[] };
    const t = lista.temas.find((x) => x.id === d.id)!;
    expect(t.origem).toBe("wordpress");
    expect(t.previa).toMatch(/^[0-9a-f-]{36}$/);
    expect(t.fundo).toMatch(/^[0-9a-f-]{36}$/);
  });
});
