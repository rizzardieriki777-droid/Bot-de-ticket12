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

function Shell() {
  const { pathname } = useLocation();
  const primary = NAV.filter((n) => n.primary);
  const moreActive = !primary.some((n) => pathname.startsWith(n.href));
  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 pb-28 pt-4">
      <div className="mb-5"><ZennvyLogo size={30} /></div>
      <div key={pathname} className="zv-rise"><Outlet /></div>
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {[...primary, MORE_ITEM].map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <NavLink to={href} className={({ isActive }) => clsx("flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold", (href === "/more" ? moreActive : isActive) ? "text-accent" : "text-muted")}>
                {({ isActive }) => { const a = href === "/more" ? moreActive : isActive; return (<><span className={clsx("grid h-7 w-12 place-items-center rounded-full transition", a && "bg-brand text-ink")}><Icon className="size-5" aria-hidden /></span>{label}</>); }}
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
  if (profile === undefined) return <div className="grid min-h-dvh place-items-center"><ZennvyLogo size={56} wordmark={false} /></div>;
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
