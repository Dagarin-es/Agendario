/** Ventana de aviso cuando el servicio de búsqueda de direcciones (Photon) no responde. */
import { Modal } from "./Dialogs";

/** `high`: por encima del mapa, que va a pantalla completa */
export function SearchErrorDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal
      size="sm"
      high
      onClose={onClose}
      footer={<button type="button" className="btn-primary" autoFocus onClick={onClose}>Entendido</button>}
    >
      <div className="space-y-3 text-center" role="alertdialog" aria-label="Error en el servicio de búsqueda">
        <svg viewBox="0 0 48 48" className="mx-auto h-14 w-14" aria-hidden>
          <circle cx="24" cy="24" r="21" fill="#fee2e2" stroke="#dc2626" strokeWidth="3" />
          <path d="M24 13v14" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
          <circle cx="24" cy="34" r="2.6" fill="#dc2626" />
        </svg>
        <p className="font-semibold text-slate-900">Hay un error en el servicio de búsqueda</p>
        <p className="text-sm text-slate-600">No es culpa tuya ni de tus datos. Vuelve a intentarlo dentro de unos minutos, o búscala directamente en el mapa: toca el sitio exacto y pon allí la chincheta.</p>
      </div>
    </Modal>
  );
}

/** ¿Es el aviso de «el buscador no responde» del servidor (código 424)? */
export const esErrorDeBuscador = (e: unknown) => (e as { status?: number })?.status === 424;
