import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { ZennvyLogo } from "@/components/brand/ZennvyLogo";
import { BottomNav } from "./components/BottomNav";
import { useProfile } from "./lib/hooks";
import { Onboarding } from "./screens/Onboarding";
import { Dashboard } from "./screens/Dashboard";
import { Plano } from "./screens/Plano";
import { Meds } from "./screens/Meds";
import { Diary, DiaryAdd } from "./screens/Diary";
import { FoodList, FoodDetail, FoodNew } from "./screens/Food";
import { RecipeList, RecipeDetail } from "./screens/Recipes";
import { Water } from "./screens/Water";
import { Body } from "./screens/Body";
import { MoveHub, Track, Treadmill, ActivityDetail } from "./screens/Move";
import { Ai } from "./screens/Ai";
import { Settings } from "./screens/Settings";

function Shell() {
  const { pathname } = useLocation();
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[480px] px-5 pb-32 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.75rem))] md:max-w-3xl md:px-8 lg:max-w-4xl">
      <div key={pathname} className="zv-rise"><Outlet /></div>
      <BottomNav />
    </div>
  );
}

export function App() {
  const profile = useProfile();
  if (profile === undefined) return <div className="grid min-h-dvh place-items-center"><div className="zv-pop"><ZennvyLogo size={56} /></div></div>;
  if (!profile?.onboarded) return <Routes><Route path="*" element={<Onboarding />} /></Routes>;
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/plano" element={<Plano />} />
        <Route path="/meds" element={<Meds />} />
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
        <Route path="/more" element={<Navigate to="/plano" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
