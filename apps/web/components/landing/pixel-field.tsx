export const PIXEL_COLORS = [
  "#0091FF",
  "#0091FF",
  "#4DB2FF",
  "#7CC4FF",
  "#A9D8FF",
  "#D6EEFF",
  "#0077DD",
];

export interface PixelBlock {
  left: string;
  top: string;
  width: number;
  height: number;
  background: string;
  delay: number;
  duration: number;
  driftDuration: number;
}

export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makePixels(
  seed: number,
  count: number,
  band: "top" | "bottom" | "left" | "right" | "all",
): PixelBlock[] {
  const rand = mulberry32(seed);
  const blocks: PixelBlock[] = [];
  for (let i = 0; i < count; i++) {
    const color =
      PIXEL_COLORS[Math.floor(rand() * PIXEL_COLORS.length)] ?? "#0091FF";
    const small = rand() > 0.78;
    let left = 0;
    let top = 0;
    let width = small ? 5 + rand() * 8 : 16 + rand() * 84;
    let height = small ? 5 + rand() * 8 : 10 + rand() * 30;

    if (band === "top") {
      left = rand() * 100;
      top = rand() * 15;
    } else if (band === "bottom") {
      left = rand() * 100;
      top = 84 + rand() * 16;
    } else if (band === "left") {
      left = rand() * 9;
      top = 12 + rand() * 76;
      width = small ? width : 10 + rand() * 30;
      height = small ? height : 16 + rand() * 68;
    } else if (band === "right") {
      left = 91 + rand() * 9;
      top = 12 + rand() * 76;
      width = small ? width : 10 + rand() * 30;
      height = small ? height : 16 + rand() * 68;
    } else {
      left = rand() * 100;
      top = rand() * 100;
    }

    blocks.push({
      left: `${left}%`,
      top: `${top}%`,
      width: Math.round(width),
      height: Math.round(height),
      background: color,
      delay: -rand() * 3,
      duration: 4.2 + rand() * 2.4,
      driftDuration: 7 + rand() * 5,
    });
  }
  return blocks;
}

export function pixelStyle(
  block: PixelBlock,
  index: number,
): React.CSSProperties {
  // Phase the twinkle by horizontal position so a slow wave of light
  // travels across the field instead of blocks blinking at random.
  const waveDelay = -parseFloat(block.left) * 0.045 - (index % 3) * 0.35;
  const transformAnimation =
    index % 5 === 0
      ? `, pixel-drift ${block.driftDuration}s ease-in-out ${waveDelay}s infinite`
      : index % 6 === 0
        ? `, pixel-pulse ${block.driftDuration * 0.8}s ease-in-out ${waveDelay}s infinite`
        : "";
  return {
    left: block.left,
    top: block.top,
    width: block.width,
    height: block.height,
    background: block.background,
    animation: `pixel-twinkle ${block.duration}s ease-in-out ${waveDelay}s infinite${transformAnimation}`,
    willChange: "opacity, transform",
  };
}

const STRIP_PIXELS: PixelBlock[] = makePixels(97, 90, "all");

/** Dithered pixel strip used across the landing page and the app. */
export function PixelStrip({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`relative overflow-hidden ${className}`}>
      {STRIP_PIXELS.map((block, i) => (
        <span
          key={i}
          className="absolute rounded-[2px]"
          style={pixelStyle(block, i)}
        />
      ))}
    </div>
  );
}
