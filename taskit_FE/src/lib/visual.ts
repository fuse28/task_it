/**
 * Small helpers that give every project and person a stable, good-looking identity
 * (colour + initials) without needing uploaded images.
 */

// Curated hues (oklch). Chosen to sit well next to the indigo brand colour.
const HUES = [277, 250, 215, 185, 160, 135, 60, 25, 350, 320];

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

/** A CSS gradient that is always the same for the same input. */
export function gradientFor(seed: string): string {
  const hue = HUES[hash(seed.toLowerCase()) % HUES.length];
  return `linear-gradient(135deg, oklch(0.7 0.16 ${hue}), oklch(0.56 0.2 ${hue + 28}))`;
}

/** A soft tint of the same hue, for chips and backgrounds. */
export function tintFor(seed: string): { background: string; color: string } {
  const hue = HUES[hash(seed.toLowerCase()) % HUES.length];
  return {
    background: `oklch(0.7 0.16 ${hue} / 0.14)`,
    color: `oklch(0.5 0.17 ${hue})`,
  };
}

export function initialsOf(nameOrEmail?: string | null): string {
  const value = (nameOrEmail ?? "").trim();
  if (!value) return "?";
  const base = value.includes("@") ? value.split("@")[0] : value;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : base.slice(0, 2);
  return letters.toUpperCase();
}
