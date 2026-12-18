import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";

const vazir = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700", "800"],
});

export const metadata: Metadata = {
  title: "StockPulse — داشبورد موجودی و سفارش سریع",
  description:
    "Full-stack inventory monitoring and atomic order desk built with Django DRF & Next.js",
};

const themeInitScript = `
  try {
    var t = localStorage.getItem("stockpulse-theme");
    var dark = t === "dark" || (!t && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  } catch (e) {}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body
        className={`${vazir.className} sp-ambient-bg min-h-screen w-full antialiased transition-colors duration-300`}
      >
        {children}
      </body>
    </html>
  );
}