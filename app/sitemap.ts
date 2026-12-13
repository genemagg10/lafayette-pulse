import type { MetadataRoute } from "next";

const origin = "https://lafayette-pulse.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/map", "/calendar", "/who", "/election", "/projects", "/ask", "/more"];
  return paths.map((path) => ({
    url: `${origin}${path || "/"}`,
    changeFrequency: path === "" || path === "/calendar" ? "daily" : "weekly",
    priority: path === "" ? 1 : 0.7,
  }));
}
