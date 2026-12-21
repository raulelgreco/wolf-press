import { useEffect, useState } from "react";
import { api } from "../../api";
import { msgErro, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

/** Ferramentas → Demonstração: carrega o site de exemplo, só num site novo e vazio. */
export function Demonstracao() {
  const { t } = useT();
  const avisar = useAviso();
  const [vazio, setVazio] = useState<boolean | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [pronto, setPronto] = useState(false);
  useEffect(() => void api<{ vazio: boolean }>("/admin/demo").then((r) => setVazio(r.vazio)), []);
  if (vazio === null) return null;
  return (
    <>
      <Cabeca titulo={t.demonstracao} />
      <div className="max-w-2xl space-y-5">
        <p className="text-terra/80">{t.demoDica}</p>
        {pronto ? (
          <p className="flex flex-wrap items-center gap-4">
            <span role="status">{t.demoCarregada}</span>
            <a className="btn" href="/" target="_blank" rel="noreferrer">
              {t.verSite}
            </a>
          </p>
        ) : vazio ? (
          <button
            className="btn"
            disabled={carregando}
            onClick={async () => {
              setCarregando(true);
              try {
                await api("/admin/demo", { method: "POST" });
                setPronto(true);
                avisar(t.demoCarregada);
              } catch (e) {
                avisar(msgErro(e), { erro: true });
              } finally {
                setCarregando(false);
              }
            }}
          >
            {carregando ? t.carregandoDemo : t.carregarDemo}
          </button>
        ) : (
          <p className="rounded-2xl bg-creme/60 px-5 py-4 text-terra-escura">{t.demoSoVazio}</p>
        )}
      </div>
    </>
  );
}
