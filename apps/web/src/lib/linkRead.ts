import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { isAmazonUrl, parsePrice, type LinkPreview } from "@agendario/shared";
import { api, apiUrl, getFile } from "./api";
import { nativeApi } from "./native";
import { isApp, isLite } from "./platform";

export type Preview = LinkPreview & { fromPhone?: boolean };

/** Vista previa del enlace. En la app, Amazon se lee además desde el móvil (al servidor suele bloquearlo). */
export async function readLink(url: string): Promise<Preview> {
  const phone = isApp && isAmazonUrl(url) ? nativeApi.readProduct?.(url).catch(() => null) : null;
  const server = api.get<LinkPreview>(`/link-preview?url=${encodeURIComponent(url)}`).catch((e) => { if (!phone) throw e; return null; });
  const [s, p] = await Promise.all([server, phone]);
  const out: Preview = s ?? { url, title: null, image: null };
  if (!p) return out;
  const price = parsePrice(p.price);
  return { ...out, title: p.title || out.title, image: p.image || out.image, priceCents: price ?? out.priceCents, fromPhone: !!p.image };
}

const looksLikeUrl = (u: string) => /^https?:\/\/[^\s/]+\.[^\s]{2,}/i.test(u);

/**
 * La foto (y el precio) de un enlace mientras se rellena una idea o un deseo: se busca al pegarlo.
 * `src` se pide a nuestro servidor (la política de seguridad no deja cargarla directamente de la tienda).
 */
export function useLinkImage(rawUrl: string) {
  const [url, setUrl] = useState(rawUrl.trim());
  useEffect(() => {
    const t = window.setTimeout(() => setUrl(rawUrl.trim()), 600);
    return () => window.clearTimeout(t);
  }, [rawUrl]);
  const valid = looksLikeUrl(url);
  const { data, isLoading } = useQuery({ queryKey: ["link-preview", url], enabled: valid, queryFn: () => readLink(url), staleTime: Infinity, retry: false });
  const current = valid && url === rawUrl.trim() ? data : undefined;
  const src = current?.image ? apiUrl(`/link-preview/image?url=${encodeURIComponent(current.image)}`) : null;
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    if (!src) return;
    // En Lite no hay servidor: una imagen suelta no se puede pedir por su dirección, se pide al motor
    if (isLite) {
      let alive = true;
      getFile(`/link-preview/image?url=${encodeURIComponent(current!.image!)}`, "foto.jpg").catch(() => alive && setFailed(src));
      return () => { alive = false; };
    }
    const img = new Image();
    img.onerror = () => setFailed(src);
    img.src = src;
    return () => { img.onerror = null; };
  }, [src]);
  const ok = !!src && failed !== src;
  return {
    loading: valid && (isLoading || url !== rawUrl.trim()),
    image: ok ? current!.image : null,
    src: ok ? src : null,
    priceCents: current?.priceCents ?? null,
    fromPhone: !!current?.fromPhone,
  };
}
