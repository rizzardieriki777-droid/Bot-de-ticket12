import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.zennvy.fit",
  appName: "ZENNVY",
  webDir: "mobile/dist",
  backgroundColor: "#0a0a0a",
  android: { allowMixedContent: false },
  plugins: { SplashScreen: { launchShowDuration: 600, backgroundColor: "#fff50a", showSpinner: false } },
};
export default config;
