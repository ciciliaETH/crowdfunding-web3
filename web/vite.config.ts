import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * Menyalin index.html ke buat/index.html setelah build, supaya alamat /buat
 * (halaman formulir kampanye) tetap terbuka di hosting statis tanpa aturan
 * rewrite. Jalur aset relatif ("./assets/…") disesuaikan satu tingkat ke atas.
 */
function createRoute(): Plugin {
  return {
    name: "salin-halaman-buat",
    apply: "build",
    closeBundle() {
      const dist = resolve(__dirname, "dist");
      mkdirSync(resolve(dist, "buat"), { recursive: true });
      const html = readFileSync(resolve(dist, "index.html"), "utf8").replaceAll('"./', '"../');
      writeFileSync(resolve(dist, "buat/index.html"), html);
    },
  };
}

export default defineConfig({
  plugins: [react(), createRoute()],
  base: "./",
});
