import brandConfig from "@/config/brand.json";

export const BRAND = brandConfig;
export const ACCENT_COLOR = brandConfig.accentColor || "#B87355";
export const PRIMARY_TEAL = brandConfig.primaryTeal || "#0B1F44";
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

export const BRAND_HOTLINE =
  brandConfig.footerHotline || `1500-${String(brandConfig.brandAccent || "MORA").toUpperCase()}`;
export const BRAND_EMAIL_DOMAIN = `${BRAND_SLUG}.id`;

export function getFooterBrandDisplay(brandObj = brandConfig) {
  const b = brandObj || brandConfig;
  const brandName = b.brandName || brandConfig.brandName || "Cinémora";
  const accentPart = String(b.brandAccent || brandConfig.brandAccent || "MORA").toUpperCase();
  const slug =
    String(brandName)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "") || "cinemora";

  return {
    brandName,
    brandPrefix: b.brandPrefix ?? brandConfig.brandPrefix ?? "Ciné",
    brandAccent: b.brandAccent ?? brandConfig.brandAccent ?? "mora",
    brandShort: b.brandShort || brandConfig.brandShort || "c.mora",
    taglineId: b.footerTaglineId || brandConfig.footerTaglineId || "Pengalaman Nonton Terbaik",
    taglineEn: b.footerTaglineEn || brandConfig.footerTaglineEn || "Pure Cinema, No Gimmicks",
    hotlineLabel: b.footerHotlineLabel || `Halo ${brandName}`,
    hotline: b.footerHotline || `1500-${accentPart}`,
    email: b.footerEmail || `cs@${slug}.id`,
    copyright: b.footerCopyright || `© 2026 ${brandName}`,
  };
}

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

function getLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const chan = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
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

function buildShadeScale(prefix, baseHex) {
  return {
    [`${prefix}-50`]: mixHex(baseHex, "#FFFFFF", 0.94),
    [`${prefix}-100`]: mixHex(baseHex, "#FFFFFF", 0.85),
    [`${prefix}-200`]: mixHex(baseHex, "#FFFFFF", 0.7),
    [`${prefix}-300`]: mixHex(baseHex, "#FFFFFF", 0.52),
    [`${prefix}-400`]: mixHex(baseHex, "#FFFFFF", 0.3),
    [`${prefix}-500`]: mixHex(baseHex, "#FFFFFF", 0.14),
    [`${prefix}-600`]: baseHex,
    [`${prefix}-700`]: mixHex(baseHex, "#000000", 0.15),
    [`${prefix}-800`]: mixHex(baseHex, "#000000", 0.3),
    [`${prefix}-900`]: mixHex(baseHex, "#000000", 0.45),
    [`${prefix}-950`]: mixHex(baseHex, "#000000", 0.62),
  };
}

export function computeBrandCssVars(cfg = brandConfig) {
  const accent = parseHex(cfg?.accentColor, "#B87355");
  const primary = parseHex(cfg?.primaryTeal, "#0B1F44");
  const isVeryDarkPrimary = getLuminance(primary) < 0.08;

  return {
    "--brand-accent": accent,
    "--brand-accent-hover": mixHex(accent, "#000000", 0.17),
    "--brand-accent-light": mixHex(accent, "#FFFFFF", 0.18),
    "--brand-accent-soft": mixHex(accent, "#FFFFFF", 0.91),
    "--brand-accent-border": mixHex(accent, "#FFFFFF", 0.65),
    "--brand-accent-shadow": hexToRgba(accent, 0.14),
    "--brand-accent-shadow-hover": hexToRgba(accent, 0.28),

    "--brand-primary": primary,
    "--brand-primary-hover": isVeryDarkPrimary
      ? mixHex(primary, "#FFFFFF", 0.14)
      : mixHex(primary, "#000000", 0.16),
    "--brand-primary-dark": isVeryDarkPrimary ? primary : mixHex(primary, "#000000", 0.32),
    "--brand-primary-darker": isVeryDarkPrimary
      ? mixHex(primary, "#FFFFFF", 0.1)
      : mixHex(primary, "#000000", 0.45),
    "--brand-primary-deep": isVeryDarkPrimary
      ? mixHex(primary, "#000000", 0.38)
      : mixHex(primary, "#000000", 0.58),
    "--brand-primary-mid": mixHex(primary, "#FFFFFF", 0.32),
    "--brand-primary-muted": mixHex(primary, "#FFFFFF", 0.55),
    "--brand-primary-soft": mixHex(primary, "#FFFFFF", 0.91),
    "--brand-primary-soft-hover": mixHex(primary, "#FFFFFF", 0.82),
    "--brand-primary-border": mixHex(primary, "#FFFFFF", 0.68),
    "--brand-primary-shadow": hexToRgba(primary, 0.12),

    ...buildShadeScale("--brand-amber", accent),
    ...buildShadeScale("--brand-emerald", primary),
  };
}

export const BRAND_CSS_VARS = computeBrandCssVars(brandConfig);

export const AMBIENT_BG = {
  backgroundColor: "#FFFFFF",
  backgroundImage:
    "radial-gradient(circle at 100% 100%, var(--brand-accent-shadow) 0%, rgba(255, 255, 255, 0) 52%)",
};

export default BRAND;
