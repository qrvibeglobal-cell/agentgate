
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentGate — The AI Data Gateway",
  description:
    "A programmable access and micropayment gateway for AI data and tools.",
  applicationName: "AgentGate"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
