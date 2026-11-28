import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Wider browser support than the default so older Android phones and school Chromebooks do not get a blank page.
  build: { target: ['es2018', 'chrome70', 'safari12', 'firefox70'] },
  server: {
    port: 3001,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
