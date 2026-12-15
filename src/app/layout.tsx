import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sign in | ProofLine",
  description: "Sign in to your ProofLine company workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{document.documentElement.dataset.theme=window.localStorage.getItem("proofline-theme")==="dark"?"dark":"light"}catch(e){}',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
