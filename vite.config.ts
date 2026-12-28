import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      "/webhook": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      "/auth": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Rolldown code-splitting groups. Dependencies are NOT pulled into a group
        // recursively: with manualChunks, @xyflow dragged react-dom into flow-vendor, so
        // every page (even the landing page) preloaded the flow builder and d3.
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: "react-vendor", priority: 50, test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|@remix-run[\\/]router|use-sync-external-store)[\\/]/ },
            { name: "supabase-vendor", priority: 40, test: /node_modules[\\/]@supabase[\\/]/ },
            { name: "motion-vendor", priority: 30, test: /node_modules[\\/](framer-motion|motion|motion-dom|motion-utils|gsap)[\\/]/ },
            { name: "flow-vendor", priority: 20, test: /node_modules[\\/](@xyflow|zustand|classcat)[\\/]/ },
            { name: "charts-vendor", priority: 10, test: /node_modules[\\/](recharts|d3-[a-z-]+|victory-vendor)[\\/]/ },
          ],
        },
      },
    },
  },
}));