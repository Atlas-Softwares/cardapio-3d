import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { CATEGORIAS_DEMO, PRODUTOS_DEMO, RESTAURANTES_DEMO } from "../../src/features/cardapio/services/dados-demo.ts";
import { armazenamento } from "../../src/server/armazenamento/local.ts";
import { gerarHashSenha } from "../../src/server/auth/senha.ts";
import { fecharBanco, obterBanco } from "../../src/server/db/cliente.ts";
import { categorias, membros, modelos3d, produtos, restaurantes, usuarios } from "../../src/server/db/schema.ts";
import { validarUploadGlb, validarUploadUsdz } from "../../src/server/modelos/validar-upload.ts";

// DECISÃO: a senha fixa e os logins .test são exclusivos da semente local.
if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL) {
  throw new Error("A semente de demonstração roda apenas no PGlite local.");
}

try {
  const banco = await obterBanco();
  const senhaHash = await gerarHashSenha("Cardapio-3D-Dev-2026!");
  for (const demo of RESTAURANTES_DEMO) {
    await banco.transaction(async (tx) => {
      // Uma execução completa cria todos os registros em uma transação por restaurante.
      const [restaurante] = await tx.insert(restaurantes).values({
        slug: demo.slug, nome: demo.nome, logoUrl: demo.logo, tema: demo.tema,
        avaliacaoGoogleUrl: demo.avaliacaoGoogleUrl, publicado: true,
      }).onConflictDoNothing({ target: restaurantes.slug }).returning();
      if (!restaurante) return;
      const [admin] = await tx.insert(usuarios).values({
        email: `admin@${demo.slug}.test`, nome: `Admin ${demo.nome}`, senhaHash,
      }).returning();
      await tx.insert(membros).values({ usuarioId: admin.id, restauranteId: restaurante.id });
      for (const categoria of CATEGORIAS_DEMO.filter((item) => item.restauranteSlug === demo.slug)) {
        await tx.insert(categorias).values({
          restauranteId: restaurante.id, slug: categoria.slug, nome: categoria.nome, ordem: categoria.ordem, publicado: true,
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
        }).returning();
        if (!modelo) continue;
        const glb = await readFile(resolve("public", "." + modelo.glbUrl));
        const conferido = await validarUploadGlb(glb, modelo.dimensoes);
        const glbChave = await armazenamento.salvar(restaurante.id, produto.id, "glb", glb);
        let usdzChave;
        if (modelo.usdzUrl) {
          const usdz = await readFile(resolve("public", "." + modelo.usdzUrl));
          validarUploadUsdz(usdz);
          usdzChave = await armazenamento.salvar(restaurante.id, produto.id, "usdz", usdz);
        }
        await tx.insert(modelos3d).values({
          ...conferido, restauranteId: restaurante.id, produtoId: produto.id, glbChave, usdzChave,
          posterUrl: modelo.posterUrl, origem: modelo.origem, credito: modelo.credito,
          validacaoEscala: usdzChave && conferido.validacaoEscala === "validada-arquivo" ? "pendente" : conferido.validacaoEscala,
          arHabilitado: !usdzChave && modelo.arHabilitado && conferido.validacaoEscala === "validada-arquivo",
        });
      }
    });
  }
  console.log("Semente de demonstração aplicada.");
} finally {
  await fecharBanco();
}
