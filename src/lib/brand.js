import brandConfig from "@/config/brand.json";

export const BRAND = brandConfig;
export const ACCENT_COLOR = brandConfig.accentColor || "#D97706";
export const PRIMARY_TEAL = brandConfig.primaryTeal || "#0E8A78";
export const BRAND_SLUG =
  String(brandConfig.brandName || "cinemora")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "") || "cinemora";

export const BRAND_SHORT_PARTS = (() => {
  const short = String(brandConfig.brandShort || "c.mora");
  const idx = short.indexOf(".");
  if (idx === -1) return { prefix: short, dot: "", suffix: "" };
  return {
    prefix: short.slice(0, idx),
    dot: "·",
    suffix: short.slice(idx + 1),
  };
})();

export const BRAND_HOTLINE = `1500-${String(brandConfig.brandAccent || "MORA").toUpperCase()}`;
export const BRAND_EMAIL_DOMAIN = `${BRAND_SLUG}.id`;

function parseHex(hex, fallback) {
  const clean = String(hex || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
  return fallback;
}

function hexToRgb(hex) {
  const clean = parseHex(hex, "#000000").slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function mixHex(hexA, hexB, weightB) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = Math.min(1, Math.max(0, weightB));
  const toHex = (n) => Math.round(n).toString(16).padStart(2, "0");
  return `#${toHex(a.r * (1 - w) + b.r * w)}${toHex(a.g * (1 - w) + b.g * w)}${toHex(a.b * (1 - w) + b.b * w)}`;
}

function hexToRgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function computeBrandCssVars(cfg = brandConfig) {
  const accent = parseHex(cfg?.accentColor, "#D97706");
  const primary = parseHex(cfg?.primaryTeal, "#0E8A78");

  return {
    "--brand-accent": accent,
    "--brand-accent-hover": mixHex(accent, "#000000", 0.17),
    "--brand-accent-light": mixHex(accent, "#FFFFFF", 0.18),
    "--brand-accent-soft": mixHex(accent, "#FFFFFF", 0.91),
    "--brand-accent-border": mixHex(accent, "#FFFFFF", 0.65),
    "--brand-accent-shadow": hexToRgba(accent, 0.14),
    "--brand-accent-shadow-hover": hexToRgba(accent, 0.28),

    "--brand-primary": primary,
    "--brand-primary-hover": mixHex(primary, "#000000", 0.16),
    "--brand-primary-dark": mixHex(primary, "#000000", 0.36),
    "--brand-primary-darker": mixHex(primary, "#000000", 0.48),
    "--brand-primary-deep": mixHex(primary, "#000000", 0.58),
    "--brand-primary-mid": mixHex(primary, "#FFFFFF", 0.32),
    "--brand-primary-muted": mixHex(primary, "#FFFFFF", 0.55),
    "--brand-primary-soft": mixHex(primary, "#FFFFFF", 0.9),
    "--brand-primary-soft-hover": mixHex(primary, "#FFFFFF", 0.8),
    "--brand-primary-border": mixHex(primary, "#FFFFFF", 0.68),
    "--brand-primary-shadow": hexToRgba(primary, 0.12),
  };
}

export const BRAND_CSS_VARS = computeBrandCssVars(brandConfig);

export const AMBIENT_BG = {
  backgroundColor: "#FFFFFF",
  backgroundImage:
    "radial-gradient(circle at 100% 100%, var(--brand-accent-shadow) 0%, rgba(255, 255, 255, 0) 52%)",
};

export default BRAND;
