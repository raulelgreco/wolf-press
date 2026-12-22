import { describe, expect, it } from "vitest";
import { versaoMudou } from "../app/components/aviso-versao";

describe("aviso de versão nova", () => {
  it("só avisa quando o /versao.json publicado traz outra marca", () => {
    expect(versaoMudou("abc", { versao: "abd", data: "x" })).toBe(true);
    expect(versaoMudou("abc", { versao: "abc" })).toBe(false);
    for (const d of [null, undefined, "abd", {}, { versao: 1 }]) expect(versaoMudou("abc", d)).toBe(false);
  });
});
