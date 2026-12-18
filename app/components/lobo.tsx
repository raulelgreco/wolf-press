/**
 * Emblema e mascote embutidos ("lobo" em Aparência). No Wolf Press aberto eles ficam vazios: o lobinho é a
 * marca de um site específico e não faz parte do sistema. Cada site pode enviar o próprio emblema e mascote
 * como imagem em Aparência → Personalizar.
 */
export function Lobo(_: { size?: number; emblema?: boolean; vivo?: boolean; className?: string }) {
  return null;
}

export function LoboInteiro(_: { size?: number; pose?: "sentado" | "acena" | "compasso"; className?: string }) {
  return null;
}
