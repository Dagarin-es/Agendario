import { QueryClient } from "@tanstack/react-query";
import { openedSince } from "./lib/vault";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { createStore, del, get, set } from "idb-keyval";
import { APP_VERSION } from "@agendario/shared";
import { OfflineError } from "./lib/api";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { LockGate } from "./components/LockScreen";
import { ConfirmProvider } from "./components/Dialogs";
import "./styles.css";
import "./dark.css";
import "./app.css";
import "./glass.css";
import "./ficha.css";
import "./regalos.css";
import { applyTransparency } from "./lib/glass";
import { applyIconStyle } from "./lib/iconStyle";
import { isApp } from "./lib/platform";
import { initTheme } from "./lib/theme";
import { initNative } from "./lib/native";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Toasts } from "./components/Toasts";
import { reloadOnce } from "./lib/lazyRetry";

initTheme();
applyTransparency();
applyIconStyle();
document.documentElement.classList.toggle("web", !isApp);
void initNative();
// Un trozo de la web que ya no existe (recién actualizada): se recarga una vez
window.addEventListener("vite:preloadError", (e) => { if (reloadOnce()) e.preventDefault(); });

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (n, e) => !(e instanceof OfflineError) && n < 1,
      refetchOnWindowFocus: true,
      // Siempre se intenta: si no hay conexión, la API responde con lo guardado en el dispositivo
      networkMode: "offlineFirst",
      gcTime: 7 * 24 * 3600_000,
    },
    mutations: { networkMode: "offlineFirst" },
  },
});

// Lite: una acción de una notificación (p. ej. «Hecho») ha cambiado los datos
window.addEventListener("agendario-datos", () => void queryClient.invalidateQueries());

// Modo sin conexión: las pantallas visitadas se guardan en el dispositivo (las fichas van aparte)
const idb = createStore("agendario-cache", "queries");
const persister = createAsyncStoragePersister({
  storage: { getItem: (k) => get(k, idb), setItem: (k, v) => set(k, v, idb), removeItem: (k) => del(k, idb) },
  throttleTime: 2000,
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 7 * 24 * 3600_000,
        buster: APP_VERSION,
        dehydrateOptions: {
          // Con el espacio privado abierto, lo que se pida desde entonces no se guarda en el dispositivo
          shouldDehydrateQuery: (q) => q.state.status === "success" && !["contact", "link-preview", "history"].includes(String(q.queryKey[0])) && !(openedSince() !== null && q.state.dataUpdatedAt >= openedSince()!),
        },
      }}
    >
      <BrowserRouter>
        <ErrorBoundary>
          <ConfirmProvider>
            <App />
            <LockGate />
            <Toasts />
          </ConfirmProvider>
        </ErrorBoundary>
      </BrowserRouter>
    </PersistQueryClientProvider>
  </StrictMode>,
);
