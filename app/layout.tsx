import type { Metadata } from "next";
import "./globals.css"; import "./skin.css"; import "./launcher.css"; import "./broadcast.css"; import "./studio.css";

export const metadata: Metadata = {
  title: "Lunaris Christmas Cup | League of Legends",
  description: "Drabinka Lunaris Christmas Cup. Sprawdź terminarz i wyniki pojedynków 1 na 1 w świątecznym turnieju League of Legends.",
  icons: {icon: "/cup.png"}
};
export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="pl"><head><link rel="preload" as="font" type="font/woff2" href="/fonts/Newsreader-latin.woff2" crossOrigin="anonymous"/></head><body>{children}</body></html>;
}

