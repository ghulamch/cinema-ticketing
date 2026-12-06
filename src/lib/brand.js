import brandConfig from "@/config/brand.json";

export const BRAND = brandConfig;
export const ACCENT_COLOR = brandConfig.accentColor || "#D97706";
export const PRIMARY_TEAL = brandConfig.primaryTeal || "#0E8A78";
export const BRAND_SLUG = String(brandConfig.brandName || "cinemora")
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
export const AMBIENT_BG = {
  backgroundColor: "#FFFFFF",
  backgroundImage: `radial-gradient(circle at 100% 100%, ${ACCENT_COLOR}14 0%, ${ACCENT_COLOR}08 26%, transparent 52%)`,
};

export default BRAND;
