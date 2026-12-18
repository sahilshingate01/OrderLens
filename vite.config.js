import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  optimizeDeps: { exclude: ["onnxruntime-web"] },
  build: {
    chunkSizeWarningLimit: 950,
    rolldownOptions: { input: ["index.html", "evidence.html"] },
  },
});
