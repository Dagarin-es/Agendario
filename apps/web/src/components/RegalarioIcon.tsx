/** Icono de Regalario («la libreta envuelta»): el fondo toma el color del tema, como el de Agendario. */
export function RegalarioIcon({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <rect width="96" height="96" rx="22" fill="var(--color-indigo-700, #4338CA)" />
      <rect x="22" y="16" width="44" height="64" rx="6" fill="#fff" />
      <rect x="66" y="20" width="12" height="14" rx="3" fill="#FCD34D" />
      <rect x="66" y="38" width="12" height="14" rx="3" fill="#A5B4FC" />
      <rect x="66" y="56" width="12" height="14" rx="3" fill="#F9A8D4" />
      <rect x="38" y="24" width="10" height="56" fill="#FCD34D" />
      <rect x="22" y="45" width="44" height="10" fill="#FCD34D" />
      <g transform="translate(43 29) scale(1.15)" fill="#FCD34D" stroke="#312E81" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M0 0 C-4 -12 -18 -13 -17 -5 C-16 1 -7 1 0 0 Z" />
        <path d="M0 0 C4 -12 18 -13 17 -5 C16 1 7 1 0 0 Z" />
        <circle cx="0" cy="-1" r="4" />
      </g>
    </svg>
  );
}
