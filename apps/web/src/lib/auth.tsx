import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@agendario/shared";
import { api, ApiError } from "./api";
import { setMediaToken, setToken } from "./platform";
import { lockVault } from "./vault";
import { syncNativeReminders } from "./native";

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
        if (e instanceof ApiError && e.status === 401) return null;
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
