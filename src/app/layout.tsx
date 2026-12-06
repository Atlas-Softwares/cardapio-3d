// Metadata: tipo usado para configurar informações da página.
import type { Metadata } from "next";

// ReactNode: representa o conteúdo que o React consegue renderizar.
import type { ReactNode } from "react";

// Archivo: fonte livre (OFL) com eixo de largura, otimizada pelo Next.js.
import { Archivo } from "next/font/google";

// Estilos globais, Tailwind e tokens white-label.
import "./globals.css";

// Fonte padrão; cada restaurante pode trocar as cores pelo tema.
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

// Metadados padrão; as páginas de cada restaurante sobrescrevem o título.
export const metadata: Metadata = {
  title: "Cardápio 3D",
  description: "Cardápio digital com visualização dos pratos em 3D e realidade aumentada.",
};

// Layout raiz, comum a todas as rotas: idioma e fonte.
// children: conteúdo da página e dos layouts internos.
export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className={`${archivo.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
