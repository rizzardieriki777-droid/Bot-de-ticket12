import { ChartNoAxesColumn, ChefHat, House, User } from "lucide-react";
import { DumbbellIcon } from "../ui";
import clsx from "clsx";
import { Link, useLocation } from "react-router-dom";

const ITEMS = [
  { to: "/dashboard", label: "Início", icon: House, match: ["/dashboard"] },
  { to: "/body", label: "Evolução corporal", icon: ChartNoAxesColumn, match: ["/body"] },
  { to: "/move", label: "Zennvy Move", icon: DumbbellIcon, match: ["/move"] },
  { to: "/plano", label: "Plano: receitas, alimentos, diário e IA", icon: ChefHat, match: ["/plano", "/recipes", "/food", "/diary", "/water", "/ai", "/meds"] },
  { to: "/settings", label: "Perfil e configurações", icon: User, match: ["/settings"] },
] as const;

/**
 * Navegação inferior da referência: círculos individuais (#F2F2F2) com halo branco que se fundem numa
 * cápsula ondulada; o item ativo vira lavanda (#BFA3FC) com ícone preenchido.
 */
export function BottomNav() {
  const { pathname } = useLocation();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-bg via-bg/85 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-8">
      <nav aria-label="Principal" className="pointer-events-auto relative w-full max-w-[420px]">
        <span aria-hidden className="absolute inset-x-5 top-1/2 h-[50px] -translate-y-1/2 rounded-full bg-white shadow-[0_14px_30px_-12px_rgb(0_0_0/.55)]" />
        <ul className="relative flex items-center justify-between px-1">
          {ITEMS.map(({ to, label, icon: Icon, match }) => {
            const active = match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
            return (
              <li key={to}>
                <Link to={to} aria-label={label} title={label} aria-current={active ? "page" : undefined} className="grid size-[68px] place-items-center rounded-full bg-white transition active:scale-90">
                  <span className={clsx("grid size-[56px] place-items-center rounded-full text-[#141414] transition-colors duration-300", active ? "bg-lavd" : "bg-[#f2f2f2]")}>
                    <Icon className="size-[27px]" strokeWidth={active ? 2.4 : 1.8} fill={active && to === "/dashboard" ? "currentColor" : "none"} aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
