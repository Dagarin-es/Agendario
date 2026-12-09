/** Lite: agenda sin contactos. Guía para pasarlos desde la agenda del móvil sin dar permiso de contactos a la app. */
import { useState } from "react";
import { useNavigate } from "react-router";
import { Modal } from "./Dialogs";

export function AgendaVacia() {
  const [guia, setGuia] = useState(false);
  const nav = useNavigate();
  return (
    <div className="card space-y-3 text-center">
      <p className="text-3xl" aria-hidden>🌵</p>
      <p className="font-semibold text-slate-900">Esto está muy vacío</p>
      <p className="text-sm text-slate-600">¿Quieres que copiemos los contactos que tienes en el móvil?</p>
      <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-900">🔒 Tus datos son tuyos: Agendario Lite solo los guarda en tu móvil.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primary" onClick={() => setGuia(true)}>Sí, guíame</button>
        <button type="button" className="btn-ghost" onClick={() => nav("/contacts/new")}>Prefiero crear uno</button>
      </div>
      {guia && (
        <Modal
          title="Copiar los contactos del móvil"
          onClose={() => setGuia(false)}
          footer={
            <>
              <button type="button" className="btn-ghost" onClick={() => setGuia(false)}>Ahora no</button>
              <button type="button" className="btn-primary" onClick={() => nav("/import")}>Ya lo tengo: elegir el fichero</button>
            </>
          }
        >
          <div className="space-y-3 text-left text-sm text-slate-700">
            <p className="rounded-lg bg-indigo-50 px-3 py-2 font-medium text-indigo-900">🔒 Tus datos son tuyos. Agendario Lite solo los guarda en tu móvil: no los envía a ningún sitio ni entra en tu agenda por su cuenta. Por eso lo haces tú, en dos pasos.</p>
            <p className="font-semibold text-slate-900">1. Saca tus contactos a un fichero</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Abre la app <b>Contactos</b> del móvil.</li>
              <li>Entra en su menú (☰ o ⋮) y busca <b>Ajustes</b>, <b>Gestionar contactos</b> u <b>Organizar</b>.</li>
              <li>Elige <b>Exportar contactos</b> (o «Importar o exportar»).</li>
              <li>Si te pregunta, elige la cuenta (por ejemplo, tu Google) o «Todos» y guárdalo como <b>.vcf</b> en el móvil.</li>
            </ol>
            <p className="text-xs text-slate-500">Los nombres de los menús cambian según la marca del móvil. Si no lo encuentras, busca «exportar» dentro de los ajustes de Contactos.</p>
            <p className="font-semibold text-slate-900">2. Tráelos aquí</p>
            <p>Pulsa «Ya lo tengo» y elige ese fichero. Se importan con sus fotos, cumpleaños y direcciones, y puedes seguir usando la app mientras tanto. El fichero se lee en tu móvil y no sale de él.</p>
          </div>
        </Modal>
      )}
    </div>
  );
}
