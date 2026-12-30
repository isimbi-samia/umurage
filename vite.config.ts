import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// While you work on the pages, "npm run dev" shows them here and passes api/ and uploads/ on to XAMPP.
const xampp = process.env.UMURAGE_XAMPP || "http://localhost/umurage";

export default defineConfig({
  base: "./",   // the site may live in any folder of htdocs
  server: {
    host: "localhost",
    port: 8080,
    proxy: { "/api": { target: xampp, changeOrigin: true }, "/uploads": { target: xampp, changeOrigin: true } },
  },
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 600,
    rollupOptions: { output: { manualChunks: { react: ["react", "react-dom", "react-router-dom", "@tanstack/react-query"] } } },
  },
});
