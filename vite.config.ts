import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { filterProxyPlugin } from "./vite-plugin-filter-proxy";

export default defineConfig({
  base: "/apilinkinside/",
  plugins: [react(), filterProxyPlugin()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
