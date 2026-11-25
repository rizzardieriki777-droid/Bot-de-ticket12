import { Apple, ChartSpline, House, UserRound } from "lucide-react";
import clsx from "clsx";
import { Link, useLocation } from "react-router-dom";
import { MoveIcon } from "../ds/icons";

const ITEMS = [
  { to: "/dashboard", label: "Início", icon: House, match: ["/dashboard"] },
  { to: "/body", label: "Evolução", icon: ChartSpline, match: ["/body"] },
  { to: "/move", label: "Move", icon: MoveIcon, match: ["/move"] },
  { to: "/plano", label: "Nutrição", icon: Apple, match: ["/plano", "/recipes", "/food", "/diary", "/water", "/ai", "/meds"] },
  { to: "/settings", label: "Perfil", icon: UserRound, match: ["/settings"] },
] as const;

/**
 * Navegação inferior: barra compacta em grafite translúcido, ícones de traço único e rótulos curtos.
 * Seleção discreta: ícone e rótulo acendem e uma lâmina lima (o traço do símbolo Z) marca o topo.
 */
export function BottomNav() {
  const { pathname } = useLocation();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-6" style={{ background: "linear-gradient(to top, var(--zv-bg) 35%, transparent)" }}>
      <nav aria-label="Principal" className="pointer-events-auto w-full max-w-[440px] rounded-[22px] border border-line bg-[var(--zv-nav)] shadow-[var(--zv-highlight),0_18px_40px_-16px_rgb(0_0_0/.6)] backdrop-blur-xl">
        <ul className="flex">
          {ITEMS.map(({ to, label, icon: Icon, match }) => {
            const active = match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
            return (
              <li key={to} className="flex-1">
                <Link to={to} aria-current={active ? "page" : undefined} className={clsx("group relative flex h-[60px] flex-col items-center justify-center gap-[5px] transition-colors duration-200", active ? "text-fg" : "text-faint hover:text-muted")}>
                  <span aria-hidden className={clsx("zv-blade absolute top-0 h-[3px] w-5 bg-lime transition-all duration-300", active ? "opacity-100" : "w-0 opacity-0")} />
                  <Icon className="size-[22px] transition-transform duration-200 group-active:scale-90" strokeWidth={active ? 2 : 1.75} aria-hidden />
                  <span className={clsx("text-[10.5px] leading-none tracking-[.01em]", active ? "font-semibold" : "font-medium")}>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
