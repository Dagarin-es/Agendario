import { Emo } from "./Icon";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { StorageStatus } from "@agendario/shared";
import { api } from "../lib/api";
import { useMe } from "../lib/auth";
import { useAlert } from "./Dialogs";

/** 1,2 GB, 340 MB… */
export function formatBytes(n: number) {
  if (n >= 1024 ** 4) return `${(n / 1024 ** 4).toFixed(2).replace(".", ",")} TB`;
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace(".", ",")} GB`;
  if (n >= 1024 ** 2) return `${Math.round(n / 1024 ** 2)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

export const useStorage = (enabled = true) =>
  useQuery({ queryKey: ["storage"], enabled, queryFn: () => api.get<StorageStatus>("/storage"), staleTime: 5 * 60_000, refetchInterval: 15 * 60_000, retry: false });

/** Ajustes › Copias: espacio del disco donde están los datos, desglose y límite del aviso (solo administrador). */
export function StorageSettings() {
  const qc = useQueryClient();
  const showAlert = useAlert();
  const { data, isLoading, refetch, isFetching } = useStorage();
  const [pct, setPct] = useState("10");
  useEffect(() => { if (data) setPct(String(data.alertPct)); }, [data?.alertPct]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: (v: number) => api.put<StorageStatus>("/storage/settings", { alertPct: v }),
    onSuccess: (r) => qc.setQueryData(["storage"], r),
    onError: (e) => void showAlert("No se ha podido guardar", (e as Error).message),
  });
  const n = Number(pct);
  const valid = Number.isInteger(n) && n >= 1 && n <= 99;
  const used = data ? 100 - data.freePct : 0;
  const bar = data?.alert ? "bg-red-600" : data && data.freePct < data.alertPct + 10 ? "bg-amber-500" : "bg-indigo-600";
  return (
    <section className="card mb-4">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="section-title mb-0"><Emo e="💾" /> Espacio en disco</h2>
        <button type="button" className="btn-ghost px-2 text-sm" disabled={isFetching} onClick={() => void refetch()}>{isFetching ? "Midiendo…" : "Actualizar"}</button>
      </div>
      <p className="mb-3 text-sm text-slate-500">El disco donde Agendario guarda sus datos (la carpeta <code>/opt/agendario/data</code> del servidor).</p>
      {isLoading || !data ? <p className="text-sm text-slate-400">Midiendo…</p> : (
        <div className="space-y-3">
          {data.alert && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-800 ring-1 ring-red-200" role="alert"><Emo e="⚠️" /> Queda poco espacio: solo el {data.freePct.toFixed(1).replace(".", ",")} % está libre (el aviso salta por debajo del {data.alertPct} %).</p>}
          <div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`Usado ${used.toFixed(0)} %`}><div className={`h-full ${bar}`} style={{ width: `${Math.min(100, Math.max(1, used))}%` }} /></div>
            <p className="mt-1 text-sm text-slate-700"><strong>{formatBytes(data.freeBytes)}</strong> libres de <strong>{formatBytes(data.totalBytes)}</strong> ({data.freePct.toFixed(1).replace(".", ",")} % libre)</p>
          </div>
          <div>
            <p className="mb-1 text-sm font-semibold text-slate-700">Lo que ocupa Agendario</p>
            <ul className="divide-y divide-slate-100 text-sm">
              {data.items.map((i) => (
                <li key={i.key} className="flex items-baseline justify-between gap-3 py-1.5"><span className="min-w-0">{i.label}</span><span className="shrink-0 tabular-nums text-slate-600">{formatBytes(i.bytes)}</span></li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5 rounded-xl border border-slate-200 p-3">
            <label className="block">
              <span className="label">Avisar cuando quede menos de (% libre)</span>
              <div className="flex items-center gap-2">
                <input className="input w-24" inputMode="numeric" value={pct} onChange={(e) => /^\d{0,2}$/.test(e.target.value) && setPct(e.target.value)} aria-label="Porcentaje libre para avisar" />
                <span className="text-slate-500">%</span>
                <button type="button" className="glass glass-btn gb gb-primary" disabled={!valid || save.isPending || n === data.alertPct} onClick={() => save.mutate(n)}>{save.isPending ? "Guardando…" : "Guardar"}</button>
              </div>
            </label>
            <p className="text-xs text-slate-500">Por defecto 10 %. El aviso sale en la cabecera y, en la app, como notificación. Para probarlo, sube el porcentaje por encima de lo que tienes libre (ahora, {data.freePct.toFixed(0)} %); al recuperar espacio —o al bajar el límite— se quita solo.</p>
          </div>
          <p className="text-xs text-slate-400">Medido {new Date(data.checkedAt).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · <Link className="text-indigo-700 hover:underline" to="/settings?tab=servidor">Copias de seguridad</Link> abajo.</p>
        </div>
      )}
    </section>
  );
}

/** Banda en la cabecera (solo administrador) mientras quede poco espacio. Al tocarla lleva a Ajustes › Copias. */
export function DiskAlertBanner() {
  const { data: me } = useMe();
  const { data } = useStorage(!!me?.isAdmin);
  if (!me?.isAdmin || !data?.alert) return null;
  return (
    <Link to="/settings?tab=servidor" className="disk-banner mt-1 flex w-full items-center gap-2 rounded-2xl px-3 py-1.5 text-xs font-medium" role="alert">
      <span aria-hidden="true">⚠️</span>
      <span className="min-w-0 flex-1">Queda poco espacio en el disco: {data.freePct.toFixed(1).replace(".", ",")} % libre ({formatBytes(data.freeBytes)}). Toca para verlo.</span>
    </Link>
  );
}
