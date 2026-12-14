import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/src/components/providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "Finrest | Atur Cashflow, Cicilan & Tabungan Per Rekening",
  description:
    "Catat uang masuk dan keluar, beresin cicilan pakai Avalanche atau Snowball, dan pisahin tabungan ke rekening khusus masing-masing.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0D1B35" },
    { media: "(prefers-color-scheme: dark)", color: "#090D16" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('finrest_theme');
    var theme = saved === 'dark' || saved === 'light'
      ? saved
      : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          Lewati ke konten utama
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
