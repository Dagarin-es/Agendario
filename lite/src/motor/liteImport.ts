/** «Traer de Agendario Lite» es cosa de la completa: aquí no se usa. */
const no = (): never => {
  throw new Error("Esto es de Agendario completo");
};
export const openLiteCopy = (..._a: unknown[]): never => no();
export const importLiteCopy = (_userId: string): never => no();
export const discard = async (_userId: string) => {};
