import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "coverage/**", "mobile/dist/**", "android/**", "apk/**", "data/**"]),
  {
    // app standalone (Vite): não é Next.js
    files: ["mobile/**/*.{ts,tsx}"],
    rules: { "@next/next/no-img-element": "off", "react-hooks/set-state-in-effect": "off", "react-hooks/exhaustive-deps": "off", "react-hooks/purity": "off" },
  },
]);
