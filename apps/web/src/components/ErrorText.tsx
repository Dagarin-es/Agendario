import { useState, type ReactNode } from "react";

/** 3.4 · Qué significa cada aviso de error y cómo arreglarlo (la (i) de al lado). */
const HELP: [RegExp, string, string][] = [
  [/sesión caducada/i, "Agendario te pide la contraseña si llevas más de 30 días sin abrirlo, o si se ha cerrado la sesión desde otro dispositivo.", "Vuelve a entrar con tu correo y tu contraseña. No se pierde nada."],
  [/usuario desactivado/i, "La persona que administra el servidor ha desactivado esta cuenta.", "Pídele que la vuelva a activar en Ajustes › Servidor."],
  [/sin conexión|no está guardado en el dispositivo|el servidor no responde/i, "El dispositivo no llega al servidor de Agendario: sin Internet, fuera de tu red o con el servidor apagado.", "Comprueba la conexión (wifi o datos) y que el servidor esté encendido. Lo que se pueda guardar sin conexión se enviará solo."],
  [/demasiado grande/i, "El fichero supera lo que admite el servidor o el proxy que tiene delante.", "Usa un fichero más pequeño o pide a quien administre el servidor que suba «client_max_body_size» en el proxy."],
  [/tardado demasiado|error 50[04]|error 408|error del servidor/i, "El servidor no ha podido completar lo que se le pedía.", "Vuelve a intentarlo en un momento. Si se repite, reinicia Agendario o mira su registro («docker compose logs app»)."],
  [/solo para administradores/i, "Esta acción solo la puede hacer quien administra el servidor.", "Entra con la cuenta de administrador o pídeselo."],
  [/contraseña provisional/i, "Tu cuenta tiene una contraseña puesta por el administrador.", "Cámbiala en la pantalla que aparece al entrar para seguir usando Agendario."],
  [/^error \d{3}$/i, "El servidor ha rechazado la petición.", "Cierra Agendario, vuelve a abrirlo y prueba otra vez. Si sigue, comprueba que el servidor y la app están al día."],
];

export const errorHelp = (message: string) => HELP.find(([re]) => re.test(message.trim()));

/** Un mensaje de error y, si lo conocemos, una (i) que despliega la explicación. */
export function ErrorText({ children, className = "text-red-600" }: { children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  const help = typeof children === "string" ? errorHelp(children) : undefined;
  return (
    <div className={className}>
      <span>{children}</span>
      {help && (
        <button type="button" className="ml-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-current align-text-bottom text-xs font-bold italic leading-none" aria-expanded={open} aria-label="Qué significa y cómo solucionarlo" title="Qué significa y cómo solucionarlo" onClick={() => setOpen((v) => !v)}>i</button>
      )}
      {help && open && (
        <div className="mt-2 rounded-xl bg-slate-100 px-3 py-2 text-left text-sm text-slate-700">
          <p><b>Qué pasa:</b> {help[1]}</p>
          <p className="mt-1"><b>Cómo se arregla:</b> {help[2]}</p>
        </div>
      )}
    </div>
  );
}
