import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { tools } from "./src/tools";

/** Gives every tool its own page with its own title, so links and search results make sense. */
const pages = (): Plugin => ({
  name: "tool-pages",
  apply: "build",
  closeBundle() {
    const html = readFileSync("dist/index.html", "utf8");
    const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
    for (const tool of tools) {
      const page = html
        .replace(/<title>.*?<\/title>/, () => `<title>${escape(tool.title)} | Deskset</title>`)
        .replace(/(name="description" content=")[^"]*/, (_, start: string) => start + escape(tool.line))
        .replace(/(property="og:title" content=")[^"]*/, (_, start: string) => start + escape(tool.title))
        .replace(/(property="og:description" content=")[^"]*/, (_, start: string) => start + escape(tool.line));
      mkdirSync(`dist/${tool.slug}`, { recursive: true });
      writeFileSync(`dist/${tool.slug}/index.html`, page);
    }
    writeFileSync("dist/404.html", html.replace("<title>", '<meta name="robots" content="noindex" /><title>'));
  },
});

export default defineConfig({ base: "/deskset/", plugins: [react(), pages()] });
