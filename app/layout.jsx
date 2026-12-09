import "./globals.css";

export const metadata = {
  title: "Sócio Torcedor CAP",
  description: "Programa oficial de relacionamento com o torcedor do Clube Atlético Patrocinense.",
  applicationName: "Sócio Torcedor CAP",
  manifest: "/manifest.webmanifest"
};

export const viewport = {
  themeColor: "#111827",
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
