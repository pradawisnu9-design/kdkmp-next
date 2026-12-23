import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KDKMP Manager Dashboard",
  description: "Dashboard tugas, tautan, dan inbox WhatsApp KDKMP.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
