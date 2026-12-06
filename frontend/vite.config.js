import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ["jspdf"] },
  build: {
    rollupOptions: {
      output: {
        // Tesseract locates its language file by name within the supplied directory.
        assetFileNames: asset => asset.names.includes("eng.traineddata.gz")
          ? "assets/soil-ocr/eng.traineddata.gz"
          : "assets/[name]-[hash][extname]",
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.API_PROXY_TARGET || "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },
});
