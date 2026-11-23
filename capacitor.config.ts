import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.zennvy.fit",
  appName: "ZENNVY",
  webDir: "mobile/dist",
  backgroundColor: "#070b19",
  android: { allowMixedContent: false },
  plugins: { SplashScreen: { launchShowDuration: 600, backgroundColor: "#070b19", showSpinner: false } },
};
export default config;
