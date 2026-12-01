import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "InfinityMail - Unlimited Temporary Email",
  description: "Sistem auto generate email tanpa batas untuk keperluan startup, testing otomasi, QA, dan development.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>
        {children}
      </body>
    </html>
  );
}
