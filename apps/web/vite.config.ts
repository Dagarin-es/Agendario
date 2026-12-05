import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// mode «app»: la interfaz para la app de Android (sin service worker; la carga Capacitor desde el móvil)
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    mode !== "app" && VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Agendario",
        short_name: "Agendario",
        description: "Agenda de contactos vitaminada, sincronizada, con recordatorios de regalos, copias automáticas y búsqueda de duplicados",
        lang: "es",
        theme_color: "#4338ca",
        background_color: "#f8fafc",
        display: "standalone",
        start_url: "/",
        // «Compartir» desde Android (PWA instalada) → Añadir idea de regalo
        share_target: { action: "/share-gift", method: "GET", enctype: "application/x-www-form-urlencoded", params: { title: "title", text: "text", url: "url" } },
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // La API nunca se cachea en el service worker: los datos siempre vienen del servidor.
        navigateFallbackDenylist: [/^\/api\//, /^\/manual\//],
      },
    }),
  ],
  server: {
    // En desarrollo, la web (5173) reenvía /api al servidor (3002).
    proxy: { "/api": "http://localhost:3002" },
  },
}));
