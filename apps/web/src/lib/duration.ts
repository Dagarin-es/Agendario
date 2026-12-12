/** Duración de una llamada: «12 min», «1 h 5 min». */
export const fmtDuration = (min: number | null | undefined) => {
  if (min == null) return "";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
};
