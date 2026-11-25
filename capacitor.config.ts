import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.zennvy.fit",
  appName: "ZENNVY",
  webDir: "mobile/dist",
  backgroundColor: "#1c1c1c",
  android: { allowMixedContent: false },
  plugins: { SplashScreen: { launchShowDuration: 600, backgroundColor: "#1c1c1c", showSpinner: false } },
};
export default config;
