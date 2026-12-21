import type { Link } from "../api";

export type Rede = "instagram" | "linkedin" | "lattes" | "orcid" | "facebook" | "youtube" | "whatsapp";

/** Ícone da rede pelo endereço do link; outros endereços ficam só com o nome. */
export function rede(url: string): Rede | null {
  try {
    const h = new URL(url).hostname.replace(/^www\./, "");
    if (h === "instagram.com" || h.endsWith(".instagram.com")) return "instagram";
    if (h === "linkedin.com" || h.endsWith(".linkedin.com")) return "linkedin";
    if (h === "lattes.cnpq.br") return "lattes";
    if (h === "orcid.org") return "orcid";
    if (h === "facebook.com" || h.endsWith(".facebook.com") || h === "fb.com") return "facebook";
    if (h === "youtube.com" || h.endsWith(".youtube.com") || h === "youtu.be") return "youtube";
    if (h === "wa.me" || h === "whatsapp.com" || h.endsWith(".whatsapp.com")) return "whatsapp";
  } catch {}
  return null;
}

export function Icone({ tipo, className = "size-5" }: { tipo: Rede; className?: string }) {
  if (tipo === "lattes")
    // Marca simplificada do Currículo Lattes: o "L" dentro do selo.
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <path d="M9 7v10h6.5" strokeWidth="2.6" />
      </svg>
    );
  if (tipo === "orcid")
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="9.5" />
        <path d="M8.5 10.5v6M12 8v8.5h1.5a4.25 4.25 0 0 0 0-8.5z" />
        <circle cx="8.5" cy="7.6" r="0.5" fill="currentColor" />
      </svg>
    );
  if (tipo === "facebook")
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
        <path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4a21 21 0 0 0-2.3-.1c-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z" />
      </svg>
    );
  if (tipo === "youtube")
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
        <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z" />
      </svg>
    );
  if (tipo === "whatsapp")
    return (
      <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 21l1.6-4.8A9 9 0 1 1 8 19.6z" />
        <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .9a5 5 0 0 1-2.3-2.3l.9-1-1-2z" fill="currentColor" strokeWidth="1" />
      </svg>
    );
  return tipo === "instagram" ? (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  ) : (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3zM9.5 9.75h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.6 4.77 6v5.45h-4v-4.8c0-1.15-.02-2.62-1.6-2.62-1.6 0-1.84 1.25-1.84 2.54v4.88h-4z" />
    </svg>
  );
}

/**
 * Links das redes. "icone": só o ícone em botão redondo (topo e rodapé), com o nome para leitores de tela;
 * "botao": ícone + nome (página de contato). Links sem ícone conhecido mostram o nome.
 */
export function Redes({ links, modo, className = "", itemClass = "" }: { links: Link[]; modo: "icone" | "botao"; className?: string; itemClass?: string }) {
  if (links.length === 0) return null;
  return (
    <ul className={`flex flex-wrap items-center gap-2 ${className}`}>
      {links.map((l) => {
        const tipo = rede(l.url);
        const soIcone = modo === "icone" && tipo;
        return (
          <li key={l.url}>
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={soIcone ? l.label : undefined}
              title={soIcone ? l.label : undefined}
              className={soIcone ? `grid size-9 place-items-center rounded-full transition-transform duration-150 active:scale-95 ${itemClass}` : modo === "botao" ? "btn btn-ghost" : `link font-medium ${itemClass}`}
            >
              {tipo && <Icone tipo={tipo} className={soIcone ? "size-[1.15rem]" : "size-5"} />}
              {!soIcone && l.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
