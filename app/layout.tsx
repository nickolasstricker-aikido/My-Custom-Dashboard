import type { Metadata } from "next";
import "./globals.css";
import { Shell } from "@/components/Shell";
import { publicConfig } from "@/lib/aikido/config";

export const metadata: Metadata = {
  title: "Aikido API Dashboard",
  description: "Showcase of the Aikido Security public REST API: reads, writes and a custom dashboard.",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell config={publicConfig()}>{children}</Shell>
      </body>
    </html>
  );
}
