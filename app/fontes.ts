/** Fontes que o site pode usar (todas já empacotadas em app.css ou do próprio sistema; nada vem do Google). */
export const FONTES = {
  titulos: { bricolage: '"Bricolage Grotesque Variable", system-ui, sans-serif', sistema: "system-ui, sans-serif" },
  texto: { literata: '"Literata Variable", Georgia, serif', georgia: "Georgia, serif", sistema: "system-ui, sans-serif" },
  marca: { rajdhani: '"Rajdhani", system-ui, sans-serif', bricolage: '"Bricolage Grotesque Variable", system-ui, sans-serif' },
} as const;
// shortcut: só as fontes já empacotadas e as do sistema; fonte nova = um @import em app.css e uma linha aqui.
