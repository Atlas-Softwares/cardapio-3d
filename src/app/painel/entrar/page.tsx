import { EntrarView } from "@/features/admin/views/entrar-view";

export const metadata = { title: "Entrar no painel", robots: { index: false, follow: false } };

/** Exibe a entrada pública do painel de administração. */
export default function EntrarPage() {
  return <EntrarView />;
}
