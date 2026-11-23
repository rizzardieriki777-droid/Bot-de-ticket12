import { lazy, Suspense, type ComponentProps } from "react";
const Map_ = lazy(() => import("@/components/move/RouteMap"));
export function RouteMap(props: ComponentProps<typeof Map_>) {
  return <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-surface-2" />}><Map_ {...props} /></Suspense>;
}
