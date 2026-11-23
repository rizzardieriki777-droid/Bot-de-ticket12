import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ZENNVY",
    short_name: "ZENNVY",
    description: "Fitness, nutrição e performance com IA",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    lang: "pt-BR",
    icons: [{ src: "/brand/zennvy-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
