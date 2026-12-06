import "server-only";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { and, eq, isNull, notExists, sql } from "drizzle-orm";
import { CATEGORIAS_DEMO, PRODUTOS_DEMO, RESTAURANTES_DEMO } from "../../src/features/cardapio/services/dados-demo";
import { diaNoBrasil, type TipoEvento } from "../../src/features/estatisticas/models/evento";
import { gerarHashSenha } from "../../src/server/auth/senha";
import { obterBanco } from "../../src/server/db/cliente";
import { categorias, estatisticasDiarias, membros, modelos3d, produtos, restaurantes, usuarios } from "../../src/server/db/schema";
import { validarUploadGlb, validarUploadUsdz } from "../../src/server/modelos/validar-upload";

/** Lê um modelo publicado na pasta estática do próprio restaurante. */
async function lerModeloDemo(url: string, slug: string, extensao: "glb" | "usdz") {
  const prefixo = `/modelos/${slug}/`;
  if (!url.startsWith(prefixo) || !/^[\w-]+\.(glb|usdz)$/.test(url.slice(prefixo.length)) ||
      !url.endsWith(`.${extensao}`)) {
    throw new Error(`Arquivo de demonstração fora da pasta de ${slug}: ${url}`);
  }
  return readFile(resolve("public", "." + url));
}

/** Acrescenta contadores fictícios aos pratos demo que ainda não têm estatísticas. */
async function semearEstatisticasDemo() {
  const banco = await obterBanco();
  const pratos = await banco.select({
    produtoId: produtos.id, restauranteId: produtos.restauranteId, slug: produtos.slug,
  }).from(produtos).innerJoin(restaurantes, eq(restaurantes.id, produtos.restauranteId))
    .where(and(eq(restaurantes.slug, "demo"), notExists(
      banco.select({ existe: sql`1` }).from(estatisticasDiarias).where(
        and(eq(estatisticasDiarias.restauranteId, produtos.restauranteId), eq(estatisticasDiarias.produtoId, produtos.id)),
      ),
    )));
  const agora = new Date();
  const registros = pratos.flatMap(({ produtoId, restauranteId, slug }) => {
    const amostras: [TipoEvento, number][] = slug === "abacate-demonstrativo"
      ? [["ver-produto", 45], ["abrir-3d", 18], ["abrir-ar", 7], ["ar-indisponivel", 3], ["ar-falhou", 1]]
      : slug === "suco-de-laranja" ? [["ver-produto", 21]]
      // Poucas visitas e muito AR: inverte a ordem para conferir a ordenação do painel.
      : slug === "prato-referencia-28cm" ? [["ver-produto", 12], ["abrir-3d", 10], ["abrir-ar", 9]] : [];
    return [1, 5, 12, 24].flatMap((diasAtras, indice) => amostras.map(([tipo, total]) => ({
      produtoId, restauranteId, tipo, dia: diaNoBrasil(agora, diasAtras), total: total + indice,
    })));
  });
  if (registros.length) await banco.insert(estatisticasDiarias).values(registros).onConflictDoNothing();
}

/** Opções da semente de demonstração. */
type OpcoesDemo = {
  /** Cria o admin local de cada restaurante, com a senha fixa de desenvolvimento. */
  administradores?: boolean;
  /** Acrescenta contadores fictícios para a seção Estatísticas. */
  estatisticas?: boolean;
};

/**
 * Mesas e "Chamar garçom" da demonstração (feat/mesa-garcom).
 * DECISÃO: todos com 12 mesas; só o restaurante `demo` aceita chamados, para mostrar a função
 * sem ligá-la nos outros exemplos.
 */
function mesasDemo(slug: string) {
  return { quantidadeMesas: 12, chamadosHabilitados: slug === "demo" };
}

/**
 * Carrega os restaurantes de demonstração. No PGlite local cria também um admin por
 * restaurante e estatísticas fictícias; a vitrine de produção desliga os dois.
 */
export async function semearDemo({ administradores = true, estatisticas = true }: OpcoesDemo = {}) {
  const banco = await obterBanco();
  for (const demo of RESTAURANTES_DEMO) {
    await banco.transaction(async (tx) => {
      const [restaurante] = await tx.insert(restaurantes).values({
        slug: demo.slug, nome: demo.nome, descricao: demo.descricao, logoUrl: demo.logo,
        tema: demo.tema, avaliacaoGoogleUrl: demo.avaliacaoGoogleUrl, publicado: true, idiomas: demo.idiomas ?? [],
        ...mesasDemo(demo.slug),
      }).onConflictDoNothing({ target: restaurantes.slug }).returning();
      if (!restaurante) {
        // Completa a descrição em bancos semeados antes da coluna, preservando valores editados.
        if (demo.descricao) await tx.update(restaurantes).set({ descricao: demo.descricao })
          .where(and(eq(restaurantes.slug, demo.slug), isNull(restaurantes.descricao)));
        return;
      }

      if (administradores) {
        const [admin] = await tx.insert(usuarios).values({
          email: `admin@${demo.slug}.test`,
          nome: `Admin ${demo.nome}`,
          senhaHash: await gerarHashSenha("Cardapio-3D-Dev-2026!"),
        }).returning();
        await tx.insert(membros).values({ usuarioId: admin.id, restauranteId: restaurante.id });
      }
      for (const categoria of CATEGORIAS_DEMO.filter((item) => item.restauranteSlug === demo.slug)) {
        await tx.insert(categorias).values({
          restauranteId: restaurante.id, slug: categoria.slug, nome: categoria.nome, ordem: categoria.ordem, publicado: true,
          traducoes: categoria.traducoes ?? {},
        });
      }
      const listaCategorias = await tx.select().from(categorias).where(eq(categorias.restauranteId, restaurante.id));
      for (const item of PRODUTOS_DEMO.filter((produto) => produto.restauranteSlug === demo.slug)) {
        const categoria = listaCategorias.find((linha) => linha.slug === item.categoriaSlug);
        if (!categoria) throw new Error(`Categoria demo ausente para ${item.slug}.`);
        const modelo = item.modelo;
        const [produto] = await tx.insert(produtos).values({
          restauranteId: restaurante.id, categoriaId: categoria.id, slug: item.slug, nome: item.nome,
          descricao: item.descricao, precoCentavos: item.precoCentavos, fotoUrl: item.foto.url,
          fotoDescricao: item.foto.descricao, fotoIlustrativa: item.foto.ilustrativa, publicado: true,
          larguraCm: modelo?.dimensoes.larguraCm, alturaCm: modelo?.dimensoes.alturaCm,
          profundidadeCm: modelo?.dimensoes.profundidadeCm,
          dietas: item.dietas, alergenos: item.alergenos, traducoes: item.traducoes ?? {},
        }).returning();
        if (!modelo) continue;
        const glb = await lerModeloDemo(modelo.glbUrl, demo.slug, "glb");
        const conferido = await validarUploadGlb(glb, modelo.dimensoes);
        if (modelo.usdzUrl) validarUploadUsdz(await lerModeloDemo(modelo.usdzUrl, demo.slug, "usdz"));
        // DECISÃO: reaproveita a URL dos modelos demo já publicados em public/modelos.
        await tx.insert(modelos3d).values({
          ...conferido, restauranteId: restaurante.id, produtoId: produto.id,
          glbChave: modelo.glbUrl, usdzChave: modelo.usdzUrl, posterUrl: modelo.posterUrl,
          origem: modelo.origem, credito: modelo.credito,
          validacaoEscala: modelo.usdzUrl && conferido.validacaoEscala === "validada-arquivo" ? "pendente" : conferido.validacaoEscala,
          arHabilitado: !modelo.usdzUrl && modelo.arHabilitado && conferido.validacaoEscala === "validada-arquivo",
        });
      }
    });
  }
  if (estatisticas) await semearEstatisticasDemo();
}
