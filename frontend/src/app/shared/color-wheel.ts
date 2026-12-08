/** Couleurs de la roue (spec : ma couleur) : teinte = angle (0° en haut, sens horaire), saturation = distance au centre. */

export interface Hsv {
  /** 0–360 */
  h: number;
  /** 0–1 */
  s: number;
  /** 0–1 */
  v: number;
}

const hex2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');

export function hsvToHex({ h, s, v }: Hsv): string {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return `#${hex2(f(5) * 255)}${hex2(f(3) * 255)}${hex2(f(1) * 255)}`;
}

export function hexToHsv(hex: string): Hsv {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}

/** Point de la roue (relatif au centre, rayon `radius`) → teinte et saturation. */
export function pointToHueSat(dx: number, dy: number, radius: number): { h: number; s: number } {
  const h = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
  return { h, s: Math.min(1, Math.hypot(dx, dy) / radius) };
}

/** Teinte et saturation → position sur la roue, en % depuis le coin haut gauche. */
export function hueSatToPoint(h: number, s: number): { left: number; top: number } {
  const a = (h * Math.PI) / 180;
  return { left: 50 + 50 * s * Math.sin(a), top: 50 - 50 * s * Math.cos(a) };
}
