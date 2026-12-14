import type { Metadata, Viewport } from "next";
import { AppProviders } from "@/src/components/providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "Finrest | Cashflow, Debt Payoff & Dedicated Savings",
  description:
    "Track daily cashflow, pay down debt with Avalanche or Snowball, and keep each savings goal in its own account.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#023E8A" },
    { media: "(prefers-color-scheme: dark)", color: "#050D1A" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var path = window.location.pathname || '';
    var isAuth = path === '/login' || path === '/register' || path === '/reset-password';
    var theme;
    if (isAuth) {
      var hour = new Date().getHours();
      theme = (hour >= 6 && hour < 18) ? 'light' : 'dark';
    } else {
      var saved = localStorage.getItem('finrest_theme');
      theme = saved === 'dark' || saved === 'light'
        ? saved
        : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    }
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
    <html lang="en" suppressHydrationWarning>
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
          Skip to main content
        </a>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
