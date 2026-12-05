import brandConfig from "@/config/brand.json";

export const BRAND = brandConfig;
export const ACCENT_COLOR = brandConfig.accentColor || "#D97706";
export const AMBIENT_BG = {
  backgroundColor: "#FFFFFF",
  backgroundImage: `radial-gradient(circle at 100% 100%, ${ACCENT_COLOR}14 0%, ${ACCENT_COLOR}08 26%, transparent 52%)`,
};

export default BRAND;
