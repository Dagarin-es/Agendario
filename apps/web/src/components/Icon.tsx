import {
  AlarmClock, AtSign, Camera, ExternalLink, Globe, Link2, Lock, Mail, Send, MapPin, MessageCircle, Paperclip, Pencil, Phone,
  PhoneCall, Plus, Share2, Smartphone, Trash2, User, X, type LucideIcon,
} from "lucide-react";

/**
 * Iconos de línea para los botones de acción (llamar, editar, borrar, adjuntar…).
 * Toman el color del texto, así se ven igual de claros en modo claro y oscuro y en cualquier móvil
 * (los emojis 📞 📷 🗑 ✏ salían casi negros en Android). Van empaquetados en la app: no cargan nada de fuera.
 * Los emojis de contenido (regalos, efemérides, pestañas de Regalos) se quedan como están.
 */
const ICONS = {
  phone: Phone,
  call: PhoneCall,
  mobile: Smartphone,
  camera: Camera,
  trash: Trash2,
  edit: Pencil,
  attach: Paperclip,
  mail: Mail,
  send: Send,
  at: AtSign,
  chat: MessageCircle,
  link: Link2,
  external: ExternalLink,
  web: Globe,
  alarm: AlarmClock,
  lock: Lock,
  user: User,
  map: MapPin,
  share: Share2,
  plus: Plus,
  close: X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18, className = "", label }: { name: IconName; size?: number; className?: string; label?: string }) {
  const C = ICONS[name];
  return <C size={size} strokeWidth={2} className={`inline-block shrink-0 align-[-0.2em] ${className}`} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined} />;
}
