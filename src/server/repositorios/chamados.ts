import "server-only";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { abertoParaChamados } from "../../features/horario/models/horario";
import { ehMotivo, INTERVALO_CHAMADO_MS, lerMesa, type ConfiguracaoMesas, type ResultadoChamado } from "../../features/mesa-garcom/models/chamados";
import { reservarChamado } from "../auth/limite-chamados";
import { exigirAdminDe } from "../auth/sessao";
import { conferirTokenMesa, pareceTokenMesa } from "../auth/token-mesa";
import { obterBanco } from "../db/cliente";
import { chamadosMesa, restaurantes } from "../db/schema";

/**
 * Slug vindo do navegador (Server Action pública): só texto curto no formato dos slugs.
 * Qualquer outro valor é recusado antes de chegar ao banco.
 */
function ehSlugPublico(slug: unknown): slug is string {
  return typeof slug === "string" && slug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

/**
 * Confere se a mesa pertence a um cardápio público que aceita chamados e se o link veio do
 * cartão impresso (token da mesa).
 * DECISÃO: links antigos, só com ?mesa=N, deixam de chamar; é preciso imprimir os QRs de novo.
 * DECISÃO: o token depende da versão de QRs do restaurante, que vem do banco. Por isso o formato do
 * token é conferido antes (sem banco) e a assinatura depois da leitura; restaurante inexistente,
 * oculto, sem chamados ou token errado respondem o mesmo false, sem revelar qual foi o motivo.
 * Fora do horário de funcionamento (quando cadastrado) a mesa não aceita chamados.
 */
export async function mesaAceitaChamados(slug: unknown, entrada: unknown, token: unknown): Promise<boolean> {
  const mesa = lerMesa(entrada);
  if (!ehSlugPublico(slug) || mesa === null || !pareceTokenMesa(token)) return false;
  const [restaurante] = await (await obterBanco()).select({
    quantidade: restaurantes.quantidadeMesas, versaoQr: restaurantes.versaoQr, horarios: restaurantes.horarios,
  }).from(restaurantes).where(and(eq(restaurantes.slug, slug), eq(restaurantes.publicado, true), eq(restaurantes.chamadosHabilitados, true)));
  return Boolean(restaurante && conferirTokenMesa(slug, restaurante.versaoQr, mesa, token) && mesa <= restaurante.quantidade
    && abertoParaChamados(restaurante.horarios, new Date()));
}

/**
 * Grava um chamado após conferir o token da mesa, os limites por IP e por restaurante,
 * a duplicidade e o intervalo da mesa.
 * `cabecalhos` são os da requisição (IP pelo LOGIN_IP_HEADER do proxy).
 */
export async function registrarChamado(
  slug: unknown, entrada: unknown, motivo: unknown, token: unknown, cabecalhos: Pick<Headers, "get">,
): Promise<ResultadoChamado> {
  const mesa = lerMesa(entrada);
  if (!ehSlugPublico(slug) || mesa === null || !ehMotivo(motivo) || !pareceTokenMesa(token)) return { tipo: "indisponivel" };
  const banco = await obterBanco();
  const [alvo] = await banco.select({ id: restaurantes.id, versaoQr: restaurantes.versaoQr, horarios: restaurantes.horarios })
    .from(restaurantes)
    .where(and(eq(restaurantes.slug, slug), eq(restaurantes.publicado, true), eq(restaurantes.chamadosHabilitados, true)));
  // Token errado (ou de uma versão de QRs anterior) e pedido fora do horário de funcionamento
  // não chegam a gastar o limite do restaurante.
  if (!alvo || !conferirTokenMesa(slug, alvo.versaoQr, mesa, token) || !abertoParaChamados(alvo.horarios, new Date())) {
    return { tipo: "indisponivel" };
  }
  // DECISÃO: o limite conta toda tentativa com token válido, inclusive as que a mesa recusa
  // por intervalo; acima dele o cliente vê a mesma espera do intervalo ("Aguarde").
  const reserva = await reservarChamado(alvo.id, mesa, cabecalhos);
  if (!reserva.liberado) return { tipo: "aguarde", espera: reserva.espera };
  return banco.transaction(async (tx) => {
    // DECISÃO: serializa a verificação e a inserção pela linha do restaurante,
    // inclusive na primeira chamada de uma mesa. O índice também protege contra duplicatas abertas.
    const [restaurante] = await tx.select().from(restaurantes).where(eq(restaurantes.slug, slug)).for("update");
    // Confere de novo dentro da trava: "Gerar novos QRs" pode ter trocado a versão no meio do caminho.
    if (!restaurante?.publicado || !restaurante.chamadosHabilitados || mesa > restaurante.quantidadeMesas
      || !conferirTokenMesa(slug, restaurante.versaoQr, mesa, token)) {
      return { tipo: "indisponivel" };
    }
    const escopo = and(eq(chamadosMesa.restauranteId, restaurante.id), eq(chamadosMesa.mesa, mesa));
    const [aberto] = await tx.select({ id: chamadosMesa.id }).from(chamadosMesa)
      .where(and(escopo, eq(chamadosMesa.motivo, motivo), isNull(chamadosMesa.atendido))).limit(1);
    const [ultimo] = await tx.select({ criado: chamadosMesa.criado }).from(chamadosMesa)
      .where(escopo).orderBy(desc(chamadosMesa.criado)).limit(1);
    const [relogio] = await tx.select({ agora: sql<string>`clock_timestamp()::text` }).from(restaurantes)
      .where(eq(restaurantes.id, restaurante.id));
    const agora = new Date(relogio.agora);
    const espera = ultimo ? INTERVALO_CHAMADO_MS - (agora.getTime() - ultimo.criado.getTime()) : 0;
    if (aberto) return { tipo: "aberto", espera: Math.max(0, espera) };
    if (espera > 0) return { tipo: "aguarde", espera };
    await tx.insert(chamadosMesa).values({ restauranteId: restaurante.id, mesa, motivo, criado: agora });
    return { tipo: "enviado" };
  });
}

/** Lê o total de mesas e a versão dos QRs para imprimir os cartões de um restaurante autorizado. */
export async function lerConfiguracaoMesas(slug: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  const [configuracao] = await (await obterBanco()).select({
    quantidade: restaurantes.quantidadeMesas, habilitado: restaurantes.chamadosHabilitados, versaoQr: restaurantes.versaoQr,
  }).from(restaurantes).where(eq(restaurantes.id, restauranteId));
  return configuracao;
}

/**
 * Soma 1 à versão dos QRs de um restaurante autorizado: os cartões impressos deixam de chamar
 * o garçom e a página de QR passa a gerar os novos. Devolve a nova versão.
 * DECISÃO: só o restaurante da sessão muda; os outros continuam com os cartões que já têm.
 */
export async function renovarQrsDasMesas(slug: string): Promise<number> {
  const { restauranteId } = await exigirAdminDe(slug);
  const [atualizado] = await (await obterBanco()).update(restaurantes)
    .set({ versaoQr: sql`${restaurantes.versaoQr} + 1` })
    .where(eq(restaurantes.id, restauranteId)).returning();
  // A página de QR e o cardápio do restaurante leem de novo depois da ação.
  updateTag(`restaurante:${slug}`);
  return atualizado.versaoQr;
}

/** Lê a configuração e a fila para um administrador do restaurante. */
export async function lerPainelChamados(slug: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  const banco = await obterBanco();
  const [[configuracao], chamados] = await Promise.all([
    banco.select({ quantidade: restaurantes.quantidadeMesas, habilitado: restaurantes.chamadosHabilitados })
      .from(restaurantes).where(eq(restaurantes.id, restauranteId)),
    banco.select({ id: chamadosMesa.id, mesa: chamadosMesa.mesa, motivo: chamadosMesa.motivo, criado: chamadosMesa.criado })
      .from(chamadosMesa).where(and(eq(chamadosMesa.restauranteId, restauranteId), isNull(chamadosMesa.atendido)))
      .orderBy(asc(chamadosMesa.criado), asc(chamadosMesa.id)),
  ]);
  return { configuracao, chamados: chamados.map((chamado) => ({ ...chamado, criado: chamado.criado.getTime() })) };
}

/** Salva o total e controla a abertura de novos chamados. */
export async function salvarConfiguracaoMesas(slug: string, configuracao: ConfiguracaoMesas) {
  const { restauranteId } = await exigirAdminDe(slug);
  const quantidade = lerMesa(configuracao?.quantidade);
  if (quantidade === null || typeof configuracao.habilitado !== "boolean") throw new Error("Informe de 1 a 999 mesas.");
  await (await obterBanco()).update(restaurantes).set({
    quantidadeMesas: quantidade, chamadosHabilitados: configuracao.habilitado,
  }).where(eq(restaurantes.id, restauranteId));
}

/** Finaliza somente um chamado aberto do restaurante administrado. */
export async function atenderChamado(slug: string, id: string) {
  const { restauranteId } = await exigirAdminDe(slug);
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return false;
  const [atendido] = await (await obterBanco()).update(chamadosMesa).set({ atendido: sql`clock_timestamp()` })
    .where(and(eq(chamadosMesa.id, id), eq(chamadosMesa.restauranteId, restauranteId), isNull(chamadosMesa.atendido)))
    .returning();
  return Boolean(atendido);
}
