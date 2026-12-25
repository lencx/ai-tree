import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwind()],
  build: {
    target: "es2023",
    // Keep CJK glyph ranges independently cacheable in the card studio.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "three", test: /node_modules[\/]three/ },
            { name: "timeline", test: /src[\/]data[\/].*\.json$/ },
          ],
        },
      },
    },
  },
});
