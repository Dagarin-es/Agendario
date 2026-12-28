import { CalendarCheck,
  Bell, BookUser, Briefcase, Cake, Calendar, CalendarDays, CalendarRange, Funnel, CircleCheck, ClipboardList, FolderTree, Gift, Hand, Handshake, Heart, House, KeyRound,
  Lightbulb, LifeBuoy, LogOut, Map as MapIcon, PartyPopper, Palette, Pointer, RefreshCw, ScrollText, Search, Settings, ShoppingBag, ShoppingCart, Sparkles,
  Star, Tag, TreePine, TriangleAlert, Upload, Users, EyeOff, FileText, HardDrive, Eye, Mailbox, Package, Download, Ban, Repeat, Music, Dices, Utensils, Sprout,
  AlarmClock, AtSign, Camera, ExternalLink, Globe, Image as ImageIcon, Link2, Lock, Mail, Send, MapPin, MessageCircle, Paperclip, Pencil, Phone,
  PhoneCall, Plus, Share2, Smartphone, Trash2, Copy, User, UserMinus, UserPlus, X, Check, Clock, ListPlus, RotateCcw, NotebookPen, Rocket, SlidersHorizontal, type LucideIcon, Meh, ThumbsDown, ThumbsUp,
} from "lucide-react";
import { useIconStyle } from "../lib/iconStyle";

/**
 * Iconos de línea para los botones de acción (llamar, editar, borrar, adjuntar…).
 * Toman el color del texto, así se ven igual de claros en modo claro y oscuro y en cualquier móvil
 * (los emojis 📞 📷 🗑 ✏ salían casi negros en Android). Van empaquetados en la app: no cargan nada de fuera.
 * Los emojis de contenido (regalos, efemérides, pestañas de Regalos) se quedan como están.
 */
const ICONS = {
  rocket: Rocket,
  phone: Phone,
  call: PhoneCall,
  mobile: Smartphone,
  camera: Camera,
  trash: Trash2,
  copy: Copy,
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
  image: ImageIcon,
  assign: UserPlus,
  unassign: UserMinus,
  check: Check,
  clock: Clock,
  listAdd: ListPlus,
  restore: RotateCcw,
  note: NotebookPen,
  today: CalendarCheck,
  gift: Gift, thumbUp: ThumbsUp, meh: Meh, thumbDown: ThumbsDown, warn: TriangleAlert, calendar: CalendarDays, calendar2: Calendar, calendar3: CalendarRange, funnel: Funnel, refresh: RefreshCw, bulb: Lightbulb, users: Users, party: PartyPopper,
  tag: Tag, done: CircleCheck, bag: ShoppingBag, cart: ShoppingCart, settings: Settings, sparkles: Sparkles, scroll: ScrollText, book: BookUser, file: FileText,
  home: House, tree: TreePine, lifebuoy: LifeBuoy, exit: LogOut, hand: Hand, mapfull: MapIcon, key: KeyRound, search: Search, mailbox: Mailbox, list: ClipboardList,
  palette: Palette, cake: Cake, heart: Heart, secret: EyeOff, handshake: Handshake, folder: FolderTree, bell: Bell, upload: Upload, download: Download, briefcase: Briefcase,
  filter: SlidersHorizontal, pointer: Pointer, star: Star, disk: HardDrive, eye: Eye, box: Package, ban: Ban, repeat: Repeat, music: Music, dice: Dices, food: Utensils, sprout: Sprout,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

/** Colores del estilo «Colorido» (se ven bien en claro y oscuro). Los que no están aquí usan el color del texto. */
const COLORS: Partial<Record<IconName, string>> = {
  phone: "#16a34a", call: "#16a34a", mobile: "#0ea5e9", camera: "#7c3aed", trash: "#dc2626", edit: "#d97706", attach: "#64748b", mail: "#2563eb",
  send: "#2563eb", at: "#2563eb", chat: "#16a34a", link: "#0891b2", external: "#0891b2", web: "#0891b2", alarm: "#ea580c", lock: "#ca8a04", user: "#4f46e5",
  map: "#e11d48", share: "#0ea5e9", plus: "#16a34a", close: "#dc2626", image: "#7c3aed", assign: "#16a34a", unassign: "#ea580c", check: "#16a34a", clock: "#ea580c",
  listAdd: "#16a34a", restore: "#0ea5e9", note: "#ca8a04", gift: "#e11d48", thumbUp: "#16a34a", meh: "#d97706", thumbDown: "#dc2626", today: "#2563eb", warn: "#d97706", calendar: "#2563eb", calendar2: "#2563eb", calendar3: "#2563eb", funnel: "#2563eb", refresh: "#0ea5e9",
  bulb: "#eab308", users: "#4f46e5", party: "#db2777", tag: "#7c3aed", done: "#16a34a", bag: "#db2777", cart: "#ea580c", settings: "#64748b", sparkles: "#a855f7",
  scroll: "#b45309", book: "#4f46e5", file: "#64748b", home: "#0d9488", tree: "#15803d", lifebuoy: "#dc2626", exit: "#dc2626", hand: "#ca8a04", mapfull: "#0d9488",
  key: "#ca8a04", search: "#2563eb", mailbox: "#2563eb", list: "#4f46e5", palette: "#db2777", cake: "#db2777", heart: "#e11d48", secret: "#64748b", handshake: "#0d9488",
  folder: "#ca8a04", bell: "#ea580c", upload: "#2563eb", download: "#2563eb", briefcase: "#92400e", pointer: "#ca8a04", star: "#eab308", disk: "#64748b",
  eye: "#4f46e5", box: "#b45309", ban: "#dc2626", repeat: "#0ea5e9", music: "#7c3aed", dice: "#4f46e5", food: "#ea580c", sprout: "#16a34a",
};

/**
 * Modo «Colorido»: cada icono sale como un emoji propio (más «icono» que una silueta con color).
 * Los que no tienen un emoji que lo represente bien (más, cerrar, check, enlace externo, arroba…) conservan
 * su icono de línea, con su color.
 */
export const ICON_EMOJI: Partial<Record<IconName, string>> = {
  phone: "📞", call: "📲", mobile: "📱", camera: "📷", trash: "🗑️", edit: "✏️", attach: "📎", mail: "✉️", send: "📨", chat: "💬", link: "🔗", web: "🌐",
  alarm: "⏰", lock: "🔒", user: "👤", map: "📍", image: "🖼️", clock: "🕘", note: "📝", gift: "🎁", thumbUp: "👍", meh: "😐", thumbDown: "👎", warn: "⚠️", calendar: "📅", calendar2: "📆", calendar3: "🗓️", funnel: "🔽",
  refresh: "🔄", bulb: "💡", users: "👥", party: "🎉", tag: "🏷️", done: "✅", bag: "🛍️", cart: "🛒", settings: "⚙️", sparkles: "✨", scroll: "📜", book: "📒",
  file: "📄", home: "🏠", tree: "🎄", lifebuoy: "🛟", exit: "🚪", hand: "🙋", mapfull: "🗺️", key: "🔑", search: "🔍", mailbox: "📬", list: "📋",
  palette: "🎨", cake: "🎂", heart: "❤️", secret: "🤫", handshake: "🤝", folder: "🗂️", bell: "🔔", upload: "📤", download: "📥", briefcase: "💼",
  pointer: "👆", star: "⭐", disk: "💾", eye: "👁️", box: "📦", ban: "🚫", repeat: "🔁", music: "🎵", dice: "🎲", food: "🍽️", sprout: "🌱", rocket: "🚀",
};

export function Icon({ name, size = 18, className = "", label }: { name: IconName; size?: number | string; className?: string; label?: string }) {
  const C = ICONS[name];
  const color = useIconStyle() === "color";
  const emoji = color ? ICON_EMOJI[name] : undefined;
  if (emoji) {
    return (
      <span
        className={`icon-emoji inline-block shrink-0 text-center align-[-0.15em] ${className}`}
        style={{ fontSize: typeof size === "number" ? Math.round(size * 0.95) : size, lineHeight: 1, width: "1.15em" }}
        aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined}
      >{emoji}</span>
    );
  }
  return <C size={size} strokeWidth={2} color={color ? COLORS[name] : undefined} className={`inline-block shrink-0 align-[-0.2em] ${className}`} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined} />;
}

/** Emoji → icono. En «Minimalista» sale el icono de línea; en «Colorido», el emoji de siempre. Los emojis sin equivalente se quedan. */
const EMOJI: Record<string, IconName> = {
  "🎁": "gift", "🎀": "gift", "⚠️": "warn", "📝": "note", "📅": "calendar", "📆": "calendar2", "🗓️": "calendar3", "🗓": "calendar3", "🔗": "link", "🔄": "refresh", "🔁": "repeat", "📞": "phone", "📍": "map",
  "💡": "bulb", "👥": "users", "👪": "users", "🎉": "party", "🗑️": "trash", "🏷️": "tag", "✅": "done", "🛍️": "bag", "🛒": "cart", "🔒": "lock", "🔐": "lock", "💬": "chat",
  "👤": "user", "⚙️": "settings", "🧞": "sparkles", "✨": "sparkles", "📱": "mobile", "📜": "scroll", "📒": "book", "📘": "book", "📄": "file", "🏠": "home", "🎄": "tree",
  "🛟": "lifebuoy", "🚪": "exit", "🙋": "hand", "🗺️": "mapfull", "🖼️": "image", "🏞️": "image", "🔑": "key", "🔍": "search", "🔎": "search", "📷": "camera", "📬": "mailbox",
  "📮": "mailbox", "📋": "list", "🎨": "palette", "🎂": "cake", "🌐": "web", "❤️": "heart", "✏️": "edit", "🤫": "secret", "🙈": "secret", "🤝": "handshake", "🗂️": "folder",
  "📂": "folder", "🔔": "bell", "📤": "upload", "📥": "download", "📎": "attach", "💼": "briefcase", "👆": "pointer", "💾": "disk", "👁": "eye", "👁️": "eye", "📦": "box",
  "🚫": "ban", "🎵": "music", "🎲": "dice", "🍽️": "food", "➕": "plus", "⏳": "clock", "📇": "book", "🔃": "refresh", "⏰": "alarm", "🚀": "rocket",
};
export function Emo({ e, size = "1.1em" }: { e: string; size?: number | string }) {
  const style = useIconStyle();
  const name = EMOJI[e];
  if (style === "color" || !name) return <span aria-hidden="true">{e}</span>;
  return <Icon name={name} size={size} className="align-[-0.15em]" />;
}

/** Texto que empieza por un emoji («🛒 Comprado»): el emoji se cambia según el estilo de iconos. */
export function EmoText({ text }: { text: string }) {
  const i = text.indexOf(" ");
  if (i < 1) return <>{text}</>;
  return <><Emo e={text.slice(0, i)} /> {text.slice(i + 1)}</>;
}
