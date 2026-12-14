import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// La web es una web normal (sin PWA ni service worker); la app de Android es la otra forma de usarla.
// mode «app»: la interfaz para la app de Android (la carga Capacitor desde el móvil)
export default defineConfig(() => ({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    // En desarrollo, la web (5173) reenvía /api al servidor (3002).
    proxy: { "/api": "http://localhost:3002" },
  },
}));
