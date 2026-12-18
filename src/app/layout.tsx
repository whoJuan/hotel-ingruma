import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cabañas Mirador Ingrumá — Santuario Ecológico de Altura",
  description:
    "Cabañas de lujo en montaña y glamping sobre el Cerro Ingrumá en Riosucio, Caldas. Reserva tu refugio o gestiona tu estadía.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Kaushan+Script&family=Outfit:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans">
        {children}
      </body>
    </html>
  );
}
