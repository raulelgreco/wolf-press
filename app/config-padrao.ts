/** Configuração de um cliente novo (sem dependência do validador, para o site também usar como reserva). */
import type { Config } from "../worker/config";

/** Cliente novo: paleta sóbria (texto com contraste AA), fontes do sistema, sem mascote. */
export const CONFIG_PADRAO: Config = {
  aparencia: {
    cores: {
      papel: "#fbfbfa",
      creme: "#eceae4",
      terra: "#44474f",
      terraEscura: "#22252b",
      mar: "#3c6e91",
      marEscuro: "#2a4f6a",
      lima: "#e0b43c",
      limaClara: "#efd98a",
    },
    fontes: { titulos: "sistema", texto: "georgia", marca: "bricolage" },
    logo: { simbolo: "", imagem: null },
    emblema: "nenhum",
    icone: null,
    painel: "sistema",
    mascote: "nenhum",
    fundo: { imagem: null, modo: "cobrir" },
    tema: null,
  },
  rodape: { credito: { ligado: true, nome: "Agenzia Italia", link: "https://agenziaitalia.com.br", logo: "agenzia" } },
  idiomas: { ativos: ["en", "it", "es"] },
  contas: { ativo: false },
  email: { smtpHost: "", smtpUser: "", avisoPara: "" },
  categorias: { lista: [] },
  // Cliente novo: só a página inicial; as páginas criadas entram pelo painel (Aparência → Menus).
  menus: { principal: [{ tipo: "inicio", ref: "", rotulo: { pt: "", en: "", it: "", es: "" }, filhos: [] }], rodape: [] },
};
