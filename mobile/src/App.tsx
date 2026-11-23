import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import clsx from "clsx";
import { MORE_ITEM, NAV } from "@/components/shell/nav";
import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { useProfile } from "./lib/hooks";
import { Onboarding } from "./screens/Onboarding";
import { Dashboard } from "./screens/Dashboard";
import { Diary, DiaryAdd } from "./screens/Diary";
import { FoodList, FoodDetail, FoodNew } from "./screens/Food";
import { RecipeList, RecipeDetail } from "./screens/Recipes";
import { Water } from "./screens/Water";
import { Body } from "./screens/Body";
import { MoveHub, Track, Treadmill, ActivityDetail } from "./screens/Move";
import { Ai } from "./screens/Ai";
import { Settings, More } from "./screens/Settings";
import { Link } from "react-router-dom";

function Shell() {
  const { pathname } = useLocation();
  const profile = useProfile();
  const primary = NAV.filter((n) => n.primary);
  const moreActive = !primary.some((n) => pathname.startsWith(n.href));
  return (
    <div className="relative mx-auto min-h-dvh max-w-2xl px-4 pb-36 pt-4">
      {/* fundo ambiente: manchas de cor que flutuam devagar */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
        <div className="zv-float absolute -left-24 top-[-6rem] size-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="zv-float absolute -right-24 top-64 size-72 rounded-full bg-fuchsia-500/15 blur-3xl [animation-delay:-2s]" />
        <div className="zv-float absolute bottom-10 left-10 size-72 rounded-full bg-emerald-400/10 blur-3xl [animation-delay:-4s]" />
      </div>
      <header className="mb-5 flex items-center justify-between">
        <ZennvyLogo size={32} />
        <Link to="/settings" aria-label="Configurações" className="bg-brand grid size-10 place-items-center rounded-full text-sm font-black shadow-[0_8px_20px_-8px_rgb(139_92_246/.9)] active:scale-95 transition">{(profile?.name ?? "Z").trim().charAt(0).toUpperCase()}</Link>
      </header>
      <div key={pathname} className="zv-rise"><Outlet /></div>
      <nav aria-label="Principal" className="glass fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-[30px] shadow-[0_20px_50px_-15px_rgb(0_0_0/.6)]">
        <ul className="grid grid-cols-5 p-1.5">
          {[...primary, MORE_ITEM].map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <NavLink to={href} className={({ isActive }) => clsx("group flex flex-col items-center gap-0.5 rounded-3xl py-2 text-[10.5px] font-bold transition", (href === "/more" ? moreActive : isActive) ? "text-fg" : "text-muted")}>
                {({ isActive }) => { const a = href === "/more" ? moreActive : isActive; return (<>
                  <span className={clsx("grid h-8 w-12 place-items-center rounded-2xl transition-all duration-300", a ? "bg-brand scale-110 shadow-[0_8px_18px_-6px_rgb(139_92_246/.9)]" : "group-active:scale-90")}><Icon className="size-[19px]" aria-hidden /></span>{label}</>); }}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function App() {
  const profile = useProfile();
  if (profile === undefined) return <div className="mesh grid min-h-dvh place-items-center"><div className="zv-pop"><ZennvyLogo size={64} wordmark={false} /></div></div>;
  if (!profile?.onboarded) return <Routes><Route path="*" element={<Onboarding />} /></Routes>;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/diary" element={<Diary />} />
        <Route path="/diary/add" element={<DiaryAdd />} />
        <Route path="/food" element={<FoodList />} />
        <Route path="/food/new" element={<FoodNew />} />
        <Route path="/food/:id" element={<FoodDetail />} />
        <Route path="/recipes" element={<RecipeList />} />
        <Route path="/recipes/:slug" element={<RecipeDetail />} />
        <Route path="/water" element={<Water />} />
        <Route path="/body" element={<Body />} />
        <Route path="/move" element={<MoveHub />} />
        <Route path="/move/treadmill" element={<Treadmill />} />
        <Route path="/move/activity/:id" element={<ActivityDetail />} />
        <Route path="/move/:type" element={<Track />} />
        <Route path="/ai" element={<Ai />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/more" element={<More />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
