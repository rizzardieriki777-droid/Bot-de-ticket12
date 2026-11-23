"use client";

import dynamic from "next/dynamic";

export const RouteMap = dynamic(() => import("./RouteMap"), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-2xl bg-surface-2" /> });
