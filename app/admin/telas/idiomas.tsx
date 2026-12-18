import { useEffect, useState } from "react";
import { api, type Config } from "../../api";
import { msgErro, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

const OPCOES = [
  ["en", "idiomaIngles"],
  ["it", "idiomaItaliano"],
  ["es", "idiomaEspanhol"],
] as const;

/** Configurações → Idiomas: quais traduções o site mostra. O português é sempre o principal. */
export function IdiomasTela() {
  const { t } = useT();
  const avisar = useAviso();
  const [ativos, setAtivos] = useState<Config["idiomas"]["ativos"] | null>(null);
  const [salvando, setSalvando] = useState(false);
  useEffect(() => void api<Config>("/admin/config").then((c) => setAtivos(c.idiomas.ativos)), []);
  if (!ativos) return null;

  async function salvar() {
    setSalvando(true);
    try {
      await api("/admin/config/idiomas", { method: "PUT", json: { ativos } });
      avisar(t.idiomasSalvos);
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="grid max-w-xl gap-6">
      <Cabeca titulo={t.idiomasDoSite} />
      <section className="cartao-painel grid gap-3">
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="size-4 accent-[var(--color-mar)]" checked disabled />
          <span>
            <strong className="font-semibold text-terra-escura">{t.idiomaPortugues}</strong> <span className="text-terra/75">— {t.idiomaPrincipal}</span>
          </span>
        </label>
        {OPCOES.map(([l, nome]) => (
          <label key={l} className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[var(--color-mar)]"
              checked={ativos.includes(l)}
              onChange={(e) => setAtivos(e.target.checked ? OPCOES.map(([x]) => x).filter((x) => x === l || ativos.includes(x)) : ativos.filter((x) => x !== l))}
            />
            <span className="font-semibold text-terra-escura">{t[nome]}</span>
          </label>
        ))}
        <p className="mt-1 text-sm text-terra/75">{t.idiomasDica}</p>
      </section>
      <button className="btn w-fit" disabled={salvando} onClick={() => void salvar()}>
        {salvando ? t.salvando : t.salvar}
      </button>
    </div>
  );
}
