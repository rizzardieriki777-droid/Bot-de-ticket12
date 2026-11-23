import { Activity, BookOpen, Droplets, HeartPulse, LayoutDashboard, MoreHorizontal, ScanBarcode, Settings, Sparkles, Utensils, type LucideIcon } from "lucide-react";

export interface NavItem { href: string; label: string; icon: LucideIcon; primary?: boolean }

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard, primary: true },
  { href: "/diary", label: "Diário", icon: Utensils, primary: true },
  { href: "/move", label: "Move", icon: Activity, primary: true },
  { href: "/ai", label: "Zennvy AI", icon: Sparkles, primary: true },
  { href: "/food", label: "Food", icon: ScanBarcode },
  { href: "/recipes", label: "Receitas", icon: BookOpen },
  { href: "/water", label: "Água", icon: Droplets },
  { href: "/body", label: "Evolução", icon: HeartPulse },
  { href: "/settings", label: "Configurações", icon: Settings },
];
export const MORE_ITEM: NavItem = { href: "/more", label: "Mais", icon: MoreHorizontal };
