import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { clearImportResult, useImportJob } from "../lib/importJob";

/** Barra bajo la cabecera mientras se importa un .vcf (y al terminar, hasta que mires el resultado). */
export function ImportBar() {
  const job = useImportJob();
  const nav = useNavigate();
  const here = useLocation().pathname === "/import";
  // Visto el resultado y fuera de «Importar», la barra ya no tiene que volver
  const was = useRef(here);
  useEffect(() => {
    if (was.current && !here) clearImportResult();
    was.current = here;
  }, [here]);
  if (here || (!job.running && !job.result && !job.error)) return null;
  return (
    <button type="button" className={`import-bar ${job.running ? "" : job.error ? "is-failed" : "is-done"}`} onClick={() => nav("/import")} role="status">
      {job.running ? `Importando ${job.done} de ${job.total}…` : job.error ? "La importación ha fallado. Ver detalle" : "Importación terminada. Ver resultado"}
      {job.running && <span className="import-track"><span style={{ width: `${(job.done / Math.max(1, job.total)) * 100}%` }} /></span>}
    </button>
  );
}
