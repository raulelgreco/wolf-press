import { useEffect, useState } from "react";
import { api } from "../api";
import { Avisos, useDadosSite } from "../components/admin-ui";
import { AparenciaContexto } from "../components/identidade";
import { Painel } from "../admin/moldura";
import { Entrar } from "../admin/entrar";
import { IdiomaPainel } from "../admin/idioma";
import { NOME_SISTEMA } from "../components/wolf-press";

/** Marca para o site mostrar a barra de administração (o visitante comum nunca pergunta ao servidor). */
export const LOGADO = "painel:logado";
const marcar = (sim: boolean) => (sim ? localStorage.setItem(LOGADO, "1") : localStorage.removeItem(LOGADO));

export const meta = () => [{ title: "Painel" }, { name: "robots", content: "noindex" }];
export default function Admin() {
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [papel, setPapel] = useState("admin");
  const site = useDadosSite();
  // Título da aba: "Painel — Wolf Press" ou, com a marca do site, "Painel — nome do site".
  useEffect(() => {
    if (site.aparencia) document.title = `Painel — ${site.aparencia.painel === "site" ? site.nome : NOME_SISTEMA}`;
  }, [site]);
  useEffect(() => {
    api<{ admin: boolean; papel?: string }>("/auth/me")
      .then((r) => {
        marcar(r.admin);
        setPapel(r.papel ?? "admin");
        setAdmin(r.admin);
      })
      .catch(() => setAdmin(false));
  }, []);
  return (
    <AparenciaContexto.Provider value={site.aparencia}>
    <IdiomaPainel>
      <Avisos>
      {admin === null ? null : admin ? (
          <Painel
            papel={papel}
            onSair={() => {
              marcar(false);
              setAdmin(false);
            }}
          />
        ) : (
          <Entrar
            onOk={() => {
              marcar(true);
              setAdmin(true);
            }}
          />
        )}
      </Avisos>
    </IdiomaPainel>
    </AparenciaContexto.Provider>
  );
}

