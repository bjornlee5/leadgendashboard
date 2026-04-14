import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Uppgoal — Cold Outreach",
  description: "Launch targeted cold email campaigns for beauty brand outreach.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
