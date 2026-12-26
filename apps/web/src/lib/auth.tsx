import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@agendario/shared";
import { api, ApiError } from "./api";
import { isIOS, setMediaToken, setToken } from "./platform";
import { lockVault } from "./vault";
import { syncNativeReminders } from "./native";

/** 3.4 · Motivo por el que se ha vuelto a la pantalla de entrada (se enseña una vez). */
let expired = "";
export const setExpired = (message: string) => { expired = message; setToken(null); lockVault(); };
export const takeExpired = () => { const m = expired; setTimeout(() => { expired = ""; }, 0); return m; };
export const SESSION_EXPIRED_EVENT = "agendario-session-expired";

export function useMe(enabled = true) {
  return useQuery({
    queryKey: ["me"],
    enabled,
    queryFn: async () => {
      try {
        const me = await api.get<User & { mediaToken?: string }>("/auth/me");
        if (me.mediaToken) setMediaToken(me.mediaToken); // app de Android: token para fotos y descargas
        return me;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          if (e.message !== "No autenticado") { setExpired(e.message); if (isIOS) void syncNativeReminders(); }
          return null;
        }
        throw e;
      }
    },
    staleTime: Infinity,
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return async () => {
    lockVault();
    await api.post("/auth/logout").catch(() => undefined);
    setToken(null);
    void syncNativeReminders(); // en iOS, sin sesión se quitan los avisos y los datos de los widgets
    // Primero «sin sesión» y después se olvida lo demás: con clear() la pantalla no se enteraba y seguía dentro
    qc.setQueryData(["me"], null);
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    qc.getMutationCache().clear();
  };
}
