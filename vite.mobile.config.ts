import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import path from "node:path";

const r = (p: string) => path.resolve(import.meta.dirname, p);

// App standalone (Capacitor): tudo roda no aparelho, dados em IndexedDB. Reaproveita src/modules (domínio puro).
export default defineConfig({
  root: r("mobile"),
  base: "./",
  envDir: r("."),
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      { find: "next/link", replacement: r("mobile/src/shims/link.tsx") },
      { find: "@", replacement: r("src") },
    ],
    dedupe: ["react", "react-dom"],
  },
  define: { "process.env": "{}" },
  build: { outDir: r("mobile/dist"), emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
