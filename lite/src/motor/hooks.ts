/**
 * Lo único que el servidor usa de node:async_hooks: el nivel del espacio privado de cada petición.
 * Lite no tiene espacio privado, así que ninguna petición lo abre y el nivel es siempre 0.
 */
export class AsyncLocalStorage<T> {
  getStore(): T | undefined {
    return undefined;
  }
  run<R>(_valor: T, f: () => R): R {
    return f();
  }
}
