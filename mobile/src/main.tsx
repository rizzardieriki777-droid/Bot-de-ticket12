import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./theme.css";
import { App } from "./App";
import { seedIfNeeded } from "./db";

seedIfNeeded().catch(console.error).finally(() => {
  createRoot(document.getElementById("root")!).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>);
});
