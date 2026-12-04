import "./globals.css";
import { BRAND } from "@/lib/brand";

export const metadata = {
  title: `${BRAND.brandName}: ${BRAND.footerTaglineId} | Pesan Tiket Bioskop & ${BRAND.snackBrand}`,
  description: `Situs resmi ${BRAND.brandName} Cinemas Indonesia. Cek jadwal tayang film, pesan tiket bioskop, serta pesan camilan ${BRAND.snackBrand} online.`,
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className="h-full scroll-smooth antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,600&display=swap"
          rel="stylesheet"
        />
        <link
          rel="stylesheet"
          href="https://cdn-uicons.flaticon.com/2.6.0/uicons-regular-rounded/css/uicons-regular-rounded.css"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-[#0F172A] font-['Plus_Jakarta_Sans',sans-serif]">
        {children}
      </body>
    </html>
  );
}
