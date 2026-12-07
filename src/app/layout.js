import "./globals.css";
import { BRAND, BRAND_CSS_VARS } from "@/lib/brand";
import { BrandStyleSync } from "@/components/BrandStyleSync";

export const metadata = {
  title: `${BRAND.brandName}: ${BRAND.footerTaglineId} | Booking Coworking Space & Ruang Meeting`,
  description: `Platform resmi reservasi coworking space ${BRAND.brandName}. Pesan Individual Desk, Group Desk, Study Room, dan Collaborate Room dengan kunci kursi real-time, sistem poin, & QR check-in.`,
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" style={BRAND_CSS_VARS} className="h-full scroll-smooth antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,600&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdn-uicons.flaticon.com/2.6.0/uicons-regular-rounded/css/uicons-regular-rounded.css"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FDF8F3] text-[#141414] font-['Plus_Jakarta_Sans',sans-serif]">
        <BrandStyleSync />
        {children}
      </body>
    </html>
  );
}
