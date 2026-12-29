import type { SportKey } from "@/lib/ui/mappings";

// The lines people play on, seen from above: a sport's own picture for a venue without a
// photo. It fills the SportTint it lies in, whose hue it takes (.sqapp-sport-court in
// globals.css). Decorative.
export function SportCourt({ sport }: { sport: SportKey }) {
  return (
    <svg
      className="sqapp-sport-court"
      viewBox="0 0 320 180"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      {COURTS[sport]}
    </svg>
  );
}

const outline = <rect x="22" y="16" width="276" height="148" />;

const COURTS: Record<SportKey, React.ReactNode> = {
  football: (
    <>
      {outline}
      <path d="M160 16v148M22 50h44v80H22M22 72h16v36H22M298 50h-44v80h44M298 72h-16v36h16" />
      <path d="M66 76a20 20 0 0 1 0 28M254 76a20 20 0 0 0 0 28" />
      <circle cx="160" cy="90" r="30" />
      <circle cx="160" cy="90" r="2" className="is-dot" />
    </>
  ),
  basketball: (
    <>
      {outline}
      <path d="M160 16v148M22 66h56v48H22M298 66h-56v48h56" />
      <path d="M22 32h22a58 58 0 0 1 0 116H22M298 32h-22a58 58 0 0 0 0 116h22" />
      <circle cx="160" cy="90" r="22" />
      <circle cx="78" cy="90" r="22" />
      <circle cx="242" cy="90" r="22" />
    </>
  ),
  tennis: (
    <>
      {outline}
      <path d="M22 36h276M22 144h276M88 36v108M232 36v108M88 90h144M22 90h6M292 90h6" />
      <path d="M160 8v164" className="is-net" />
    </>
  ),
  volleyball: (
    <>
      {outline}
      <path d="M114 16v148M206 16v148" />
      <path d="M160 8v164" className="is-net" />
    </>
  ),
  padel: (
    <>
      <rect x="22" y="16" width="276" height="148" className="is-net" />
      <path d="M74 16v148M246 16v148M74 90h172" />
      <path d="M160 16v148" className="is-net" />
    </>
  ),
  running: (
    <>
      {[0, 14, 28, 42].map((inset) => (
        <rect
          key={inset}
          x={22 + inset}
          y={16 + inset}
          width={276 - 2 * inset}
          height={148 - 2 * inset}
          rx={74 - inset}
        />
      ))}
      <path d="M150 122v42" />
    </>
  ),
  gym: (
    <>
      <path d="M8 90h304" className="is-net" />
      <rect x="52" y="30" width="18" height="120" rx="6" />
      <rect x="76" y="46" width="14" height="88" rx="5" />
      <rect x="230" y="46" width="14" height="88" rx="5" />
      <rect x="250" y="30" width="18" height="120" rx="6" />
      <path d="M36 78v24M284 78v24" />
    </>
  ),
  swimming: (
    <>
      {outline}
      <path d="M22 53h276M22 90h276M22 127h276" className="is-rope" />
      <path d="M44 34h232M44 71h232M44 108h232M44 145h232" />
      <path d="M44 28v12M276 28v12M44 65v12M276 65v12M44 102v12M276 102v12M44 139v12M276 139v12" />
    </>
  ),
};
