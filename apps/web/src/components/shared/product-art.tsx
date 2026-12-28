// Hình vẽ nét thay cho ảnh khi món hàng chưa có ảnh. Đoán loại theo tên và nhóm hàng:
// nhìn hình là biết gọng, tròng (kèm chiết suất), kính mát hay phụ kiện. Không vẽ màu sản phẩm, để không gây hiểu lầm.
import { cn } from "@/lib/utils";

type Kind =
  | "round"
  | "square"
  | "cat"
  | "slim"
  | "kids"
  | "sun"
  | "lens"
  | "lens-dark"
  | "lens-blue"
  | "cloth"
  | "case"
  | "spray"
  | "cord"
  | "box";

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

export function artKind(name: string, category = ""): Kind {
  const n = plain(name);
  const c = plain(category);
  if (/khan/.test(n)) return "cloth";
  if (/(^|\s)hop(\s|$)|bao da/.test(n)) return "case";
  if (/nuoc|xit|dung dich/.test(n)) return "spray";
  if (/day deo|day kinh/.test(n)) return "cord";
  if (/kinh mat|kinh ram/.test(n) || /kinh mat/.test(c)) return "sun";
  if (/^trong/.test(n) || /trong kinh/.test(c)) {
    if (/doi mau|photo|mau khoi|xam|ram/.test(n)) return "lens-dark";
    if (/anh sang xanh|blue/.test(n)) return "lens-blue";
    return "lens";
  }
  if (/gong/.test(n) || /gong/.test(c)) {
    if (/tre em|kid|be /.test(n)) return "kids";
    if (/\bnu\b|mat meo/.test(n)) return "cat";
    if (/titan|kim loai|khong vien/.test(n)) return "slim";
    if (/vuong|cacbon|carbon/.test(n)) return "square";
    return "round";
  }
  return "box";
}

const GROUP: Record<Kind, string> = {
  round: "art-frame",
  square: "art-frame",
  cat: "art-frame",
  slim: "art-frame",
  kids: "art-frame",
  sun: "art-sun",
  lens: "art-lens",
  "lens-dark": "art-lens",
  "lens-blue": "art-lens",
  cloth: "art-extra",
  case: "art-extra",
  spray: "art-extra",
  cord: "art-extra",
  box: "art-extra",
};

const temples = "M7 20 3 14M57 20l4-6";

function Drawing({ kind, index }: { kind: Kind; index: string | null }) {
  switch (kind) {
    case "round":
      return (
        <>
          <circle cx="18" cy="24" r="11" />
          <circle cx="46" cy="24" r="11" />
          <path d="M29 22c2-3 4-3 6 0" />
          <path d={temples} />
        </>
      );
    case "kids":
      return (
        <g strokeWidth="3.2">
          <circle cx="19" cy="25" r="9" />
          <circle cx="45" cy="25" r="9" />
          <path d="M28 23c2-3 6-3 8 0M10 22 6 17M54 22l4-5" />
        </g>
      );
    case "square":
      return (
        <g strokeWidth="2.8">
          <rect x="7" y="15" width="22" height="18" rx="5" />
          <rect x="35" y="15" width="22" height="18" rx="5" />
          <path d="M29 21c2-2 4-2 6 0M7 19 3 14M57 19l4-5" />
        </g>
      );
    case "cat":
      return (
        <>
          <path d="M6 15c7 2 17 1 23 5 0 9-5 13-12 13-8 0-10-9-11-18ZM58 15c-7 2-17 1-23 5 0 9 5 13 12 13 8 0 10-9 11-18Z" />
          <path d="M29 21c2-2 4-2 6 0M6 15l-3-2M58 15l3-2" />
        </>
      );
    case "slim":
      return (
        <g strokeWidth="1.5">
          <path d="M8 18h20c0 9-3 14-10 14S8 27 8 18ZM36 18h20c0 9-3 14-10 14s-10-5-10-14Z" />
          <path d="M28 18h8M29 23c2-2 4-2 6 0M8 19l-5-5M56 19l5-5" />
        </g>
      );
    case "sun":
      return (
        <>
          <path
            d="M7 18h22c0 10-4 16-11 16S7 28 7 18ZM35 18h22c0 10-4 16-11 16s-11-6-11-16Z"
            fill="currentColor"
            fillOpacity="0.82"
          />
          <path d="M29 20c2-3 4-3 6 0M7 18l-4-4M57 18l4-4" />
          <path d="M12 22c1 4 2 6 4 7M40 22c1 4 2 6 4 7" stroke="hsl(var(--art-bg))" strokeWidth="1.6" />
        </>
      );
    case "lens":
    case "lens-dark":
    case "lens-blue":
      return (
        <>
          <circle cx="32" cy="24" r="19" />
          {kind === "lens-dark" && <path d="M32 5a19 19 0 0 1 0 38Z" fill="currentColor" fillOpacity="0.55" stroke="none" />}
          <path
            d="M19 20a14 14 0 0 1 9-9"
            stroke={kind === "lens-blue" ? "hsl(214 90% 55%)" : "currentColor"}
            strokeWidth={kind === "lens-blue" ? 3.5 : 1.5}
          />
          {index && (
            <text
              x="32"
              y="28.5"
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              stroke={kind === "lens-dark" ? "hsl(var(--art-bg))" : "none"}
              strokeWidth="3"
              paintOrder="stroke"
              fill="currentColor"
            >
              {index}
            </text>
          )}
        </>
      );
    case "cloth":
      return (
        <>
          <path d="M18 10h28l2 22-16 8-16-8Z" />
          <path d="m18 10 14 14 14-14M32 24v16" strokeWidth="1.3" />
        </>
      );
    case "case":
      return (
        <>
          <rect x="9" y="14" width="46" height="21" rx="10.5" />
          <path d="M10 23h44M29 23v3h6v-3" />
        </>
      );
    case "spray":
      return (
        <>
          <path d="M25 19h13a3 3 0 0 1 3 3v18a3 3 0 0 1-3 3H25a3 3 0 0 1-3-3V22a3 3 0 0 1 3-3Z" />
          <path d="M27 19v-6h9v6M27 8h11M31 8v5M42 7h3M42 11l3 1M22 28h19M22 35h19" />
        </>
      );
    case "cord":
      return (
        <>
          <path d="M14 13c-6 14 4 28 18 28s24-14 18-28" />
          <circle cx="14" cy="11" r="3" />
          <circle cx="50" cy="11" r="3" />
        </>
      );
    default:
      return (
        <>
          <path d="m32 8 18 8v18l-18 8-18-8V16Z" />
          <path d="m14 16 18 8 18-8M32 24v18" />
        </>
      );
  }
}

export function ProductArt({ name, category, className }: { name: string; category?: string; className?: string }) {
  const kind = artKind(name, category);
  const index = kind.startsWith("lens") ? (name.match(/1[.,]\d{2}/)?.[0]?.replace(",", ".") ?? null) : null;
  return (
    <span className={cn("art", GROUP[kind], className)} aria-hidden="true">
      <svg viewBox="0 0 64 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <Drawing kind={kind} index={index} />
      </svg>
    </span>
  );
}
