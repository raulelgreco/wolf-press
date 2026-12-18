import { useEffect, useRef, type ElementType, type ReactNode } from "react";

/** Container que entra uma vez ao aparecer na tela; os filhos diretos entram em cascata (CSS em app.css). */
export function Reveal({
  as: Tag = "div",
  className,
  children,
  ...rest
}: {
  as?: ElementType;
  className?: string;
  children: ReactNode;
  [prop: string]: unknown;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Atrasos que encurtam (70, 56, 45… ms): a lista entra como onda, e nunca passa de ~350ms.
    [...el.children].forEach((ch, i) =>
      (ch as HTMLElement).style.setProperty("--atraso", `${Math.round(350 * (1 - 0.8 ** i))}ms`),
    );
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          el.setAttribute("data-in", "");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [children]);
  return (
    <Tag ref={ref} data-reveal="" className={className} {...rest}>
      {children}
    </Tag>
  );
}

export const reduzMovimento = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const temMouse = () => matchMedia("(hover: hover) and (pointer: fine)").matches;
