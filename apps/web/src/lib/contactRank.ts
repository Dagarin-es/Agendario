/**
 * Orden de los resultados al buscar un contacto por nombre (2.7.1).
 * El servidor ordena por nombre; aquí, si lo escrito es el nombre de un contacto (p. ej. una empresa),
 * ese contacto va antes que los contactos que solo la tienen como empresa (o la nombran en otro dato).
 * Orden: nombre igual → empieza por lo escrito → lo contiene → el resto. Estable dentro de cada grupo.
 */
const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function rankByName<T extends { displayName: string }>(list: T[], query: string): T[] {
  const q = plano(query);
  if (!q) return list;
  const score = (c: T) => {
    const n = plano(c.displayName);
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(q)) return 2;
    return 3;
  };
  return list.map((c, i) => ({ c, i, s: score(c) })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.c);
}
