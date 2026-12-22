// Teste de fumaça no navegador, SOB DEMANDA: `npm run test:navegador`.
// Nunca roda no `npm test` nem no Vitest. Não sobe servidor nem faz build (regra da RAM):
// assume um `next start` já rodando em CARDAPIO_URL_TESTE, com o banco semeado (db:semear).
// Como preparar: docs/VALIDACAO.md, seção "Teste de fumaça no navegador".
//
// Motivo: o #412 (navegação ao prato quebrando depois de qualquer updateTag) passou por todos os
// testes unitários e só apareceu no build de produção. Aqui o caminho real é percorrido no Chrome.
import { chromium } from "playwright-core";
import { carregarAmbienteBanco } from "../db/servidor.mjs";
import { gerarTokenMesa, segredoDosQr } from "../../src/server/auth/token-mesa.ts";

carregarAmbienteBanco();

/** Endereço do servidor já rodando. */
const BASE = (process.env.CARDAPIO_URL_TESTE?.trim() || "http://localhost:3000").replace(/\/$/, "");
/** Restaurante de demonstração usado em todos os casos. */
const SLUG = "demo";
/** Servidor local (build na máquina): dá para usar o admin e o segredo de desenvolvimento. */
const LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(BASE).hostname);
/**
 * Admin do caso 2, que escreve no banco (liga e desfaz um Destaque).
 * DECISÃO: só roda com CARDAPIO_ADMIN_EMAIL e CARDAPIO_ADMIN_SENHA; no servidor local, sem elas,
 * usa o admin do db:semear. Num site hospedado sem as duas, o caso é pulado (nada é escrito).
 */
const ADMIN = process.env.CARDAPIO_ADMIN_EMAIL && process.env.CARDAPIO_ADMIN_SENHA
  ? { email: process.env.CARDAPIO_ADMIN_EMAIL, senha: process.env.CARDAPIO_ADMIN_SENHA }
  : LOCAL ? { email: "admin@demo.test", senha: "Cardapio-3D-Dev-2026!" } : null;
/** Mesa usada no caso do garçom (o demo tem 12 mesas e chamados ligados). */
const MESA = 3;
/** Espera máxima de cada passo, em ms. */
const PRAZO = Number(process.env.CARDAPIO_PRAZO_TESTE) || 15_000;
/** Texto da tela de erro do Next quando o RSC chega quebrado (era o sintoma do #412). */
const TELA_DE_ERRO = "This page couldn’t load";

/** Abre o Chrome instalado (channel chrome) ou o executável de CARDAPIO_CHROME, sem baixar navegador. */
function abrirNavegador() {
  const caminho = process.env.CARDAPIO_CHROME?.trim();
  return chromium.launch({
    ...(caminho ? { executablePath: caminho } : { channel: "chrome" }),
    headless: process.env.CARDAPIO_NAVEGADOR_VISIVEL !== "1",
  });
}

/** Erro de um passo, com a mensagem curta que vai para a saída. */
class Falha extends Error {}

/** Caso que não se aplica neste ambiente (sai como PULADO, sem falhar). */
class Pulado extends Error {}

/** Avisos que não reprovam o caso; saem numa linha "aviso" depois do resultado. */
const avisos = [];

/** Registra exceções de JavaScript da página para o caso falhar no fim. */
function vigiar(pagina, erros) {
  pagina.on("pageerror", (erro) => erros.push(`pageerror em ${pagina.url()}: ${erro.message.split("\n")[0]}`));
  return pagina;
}

/** Falha se a página mostrou a tela de erro do Next ou se houve pageerror. */
async function conferirSemErro(pagina, erros, contexto) {
  if (await pagina.getByText(/This page couldn.t load/i).count()) throw new Falha(`${contexto}: tela "${TELA_DE_ERRO}" em ${pagina.url()}`);
  if (erros.length) throw new Falha(`${contexto}: ${erros[0]}`);
}

/** Espera o h1 com o nome exato do prato. */
async function esperarTitulo(pagina, nome, contexto) {
  try {
    await pagina.getByRole("heading", { level: 1, name: nome, exact: true }).waitFor({ timeout: PRAZO });
  } catch {
    const titulo = await pagina.locator("h1").first().textContent({ timeout: 1000 }).catch(() => null);
    throw new Falha(`${contexto}: esperava o h1 "${nome}" e veio ${titulo === null ? "nenhum h1" : `"${titulo.trim()}"`} em ${pagina.url()}`);
  }
}

/** Links dos cards do cardápio aberto (sem repetir os que também estão em Destaques). */
async function linksDosCards(pagina) {
  await pagina.locator(`main a[href^="/${SLUG}/"] h3`).first().waitFor({ timeout: PRAZO });
  const hrefs = await pagina.locator(`main a[href^="/${SLUG}/"]`).evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  return [...new Set(hrefs.filter((href) => /^\/[^/?#]+\/[^/?#]+$/.test(href ?? "")))];
}

/**
 * A partir do cardápio aberto, toca em cada card, confere o h1 do prato e volta pelo histórico.
 * Tudo é navegação do cliente (o caminho que o #412 quebrava). Devolve quantos pratos abriu.
 */
async function percorrerCards(pagina, erros, contexto) {
  const hrefs = await linksDosCards(pagina);
  if (!hrefs.length) throw new Falha(`${contexto}: nenhum card no cardápio`);
  for (const href of hrefs) {
    const card = pagina.locator(`main a[href="${href}"]`).first();
    const nome = (await card.locator("h3").first().innerText()).trim();
    await card.click();
    await pagina.waitForURL((url) => url.pathname === href, { timeout: PRAZO }).catch(() => {
      throw new Falha(`${contexto}: o card "${nome}" não levou a ${href} (ficou em ${pagina.url()})`);
    });
    await esperarTitulo(pagina, nome, `${contexto}, card "${nome}"`);
    await conferirSemErro(pagina, erros, `${contexto}, card "${nome}"`);
    await pagina.goBack();
    await pagina.waitForURL((url) => url.pathname === `/${SLUG}`, { timeout: PRAZO });
    await pagina.locator(`main a[href="${href}"]`).first().waitFor({ timeout: PRAZO });
  }
  await conferirSemErro(pagina, erros, contexto);
  return hrefs.length;
}

/** Nomes dos pratos na seção Destaques do cardápio aberto (vazia se a seção não existir). */
async function nomesEmDestaque(pagina) {
  return pagina.locator('section[aria-labelledby="destaques-titulo"] h3').allInnerTexts().then((nomes) => nomes.map((nome) => nome.trim()));
}

/** Entra no painel com o admin do demo. */
async function entrarNoPainel(pagina) {
  await pagina.goto(`${BASE}/painel/entrar`);
  await pagina.getByLabel("E-mail").fill(ADMIN.email);
  await pagina.getByLabel("Senha").fill(ADMIN.senha);
  await pagina.getByRole("button", { name: "Entrar", exact: true }).click();
  await pagina.waitForURL((url) => url.pathname === "/painel", { timeout: PRAZO }).catch(() => {
    throw new Falha(`login de ${ADMIN.email} não chegou ao /painel (ficou em ${pagina.url()}); rode o db:semear neste banco`);
  });
}

/** Alterna o Destaque do prato no painel, confirmando no diálogo, e espera o novo estado. */
async function alternarDestaque(painel, nome, ligar) {
  const botao = painel.getByRole("button", { name: `Destaque: ${nome}`, exact: true });
  await botao.click();
  const dialogo = painel.getByRole("dialog");
  await dialogo.getByRole("button", { name: ligar ? "Destacar" : "Tirar destaque", exact: true }).click();
  await painel.waitForFunction(
    ({ rotulo, estado }) => document.querySelector(`button[aria-label="${CSS.escape(rotulo)}"]`)?.getAttribute("aria-pressed") === estado,
    { rotulo: `Destaque: ${nome}`, estado: String(ligar) },
    { timeout: PRAZO },
  ).catch(() => { throw new Falha(`o Destaque de "${nome}" não ficou ${ligar ? "ligado" : "desligado"} no painel`); });
}

/** Caso 1: cada card do /demo abre o prato certo. */
async function casoCards(navegador) {
  const contexto = await navegador.newContext();
  const erros = [];
  try {
    const pagina = vigiar(await contexto.newPage(), erros);
    await pagina.goto(`${BASE}/${SLUG}`);
    const total = await percorrerCards(pagina, erros, "cardápio");
    return `${total} pratos abertos pelo card, h1 certo e sem pageerror`;
  } finally {
    await contexto.close();
  }
}

/** Caso 2: editar no painel (updateTag) e navegar de novo pelo cardápio, como no #412. */
async function casoDestaque(navegador) {
  if (!ADMIN) throw new Pulado("escreve no banco; defina CARDAPIO_ADMIN_EMAIL e CARDAPIO_ADMIN_SENHA para rodar num site hospedado");
  const contexto = await navegador.newContext();
  const erros = [];
  let ligado = null;
  let painel;
  try {
    painel = vigiar(await contexto.newPage(), erros);
    await entrarNoPainel(painel);
    const livres = painel.locator('button[aria-label^="Destaque: "][aria-pressed="false"]');
    await painel.locator('button[aria-label^="Destaque: "]').first().waitFor({ timeout: PRAZO });
    if (!await livres.count()) throw new Falha("nenhum prato do demo fora dos destaques para alternar");
    const nome = (await livres.first().getAttribute("aria-label")).slice("Destaque: ".length);
    await alternarDestaque(painel, nome, true);
    ligado = nome;
    // "Ver cardápio público" abre outra aba, como o dono faz depois de editar.
    const [cardapio] = await Promise.all([
      contexto.waitForEvent("page", { timeout: PRAZO }),
      painel.getByRole("link", { name: /Ver cardápio público/ }).click(),
    ]);
    vigiar(cardapio, erros);
    await cardapio.waitForURL((url) => url.pathname === `/${SLUG}`, { timeout: PRAZO });
    await linksDosCards(cardapio);
    if (!(await nomesEmDestaque(cardapio)).includes(nome)) throw new Falha(`"${nome}" não apareceu na seção Destaques depois de destacar`);
    const total = await percorrerCards(cardapio, erros, "cardápio depois de destacar");
    await alternarDestaque(painel, nome, false);
    ligado = null;
    await cardapio.reload();
    await linksDosCards(cardapio);
    if ((await nomesEmDestaque(cardapio)).includes(nome)) throw new Falha(`"${nome}" continuou em Destaques depois de desfazer`);
    await percorrerCards(cardapio, erros, "cardápio depois de desfazer");
    return `"${nome}" entrou e saiu de Destaques; ${total} pratos navegados depois de cada edição, sem erro`;
  } finally {
    // Desfaz a alteração mesmo se um passo falhou no meio.
    if (ligado && painel) await alternarDestaque(painel, ligado, false).catch(() => {
      console.error(`  atenção: não consegui tirar "${ligado}" dos destaques; desfaça pelo painel`);
    });
    await contexto.close();
  }
}

/**
 * Caso 3: MVP só em português (IDIOMAS_LIGADOS = false). Mesmo com ?lang=en, aba e navegador em
 * inglês, o cardápio continua em português e não mostra o seletor de idioma.
 */
async function casoIdioma(navegador) {
  const contexto = await navegador.newContext({ locale: "en-US" });
  const erros = [];
  try {
    const pagina = vigiar(await contexto.newPage(), erros);
    await pagina.goto(`${BASE}/${SLUG}?lang=en`);
    await pagina.getByRole("searchbox", { name: "Buscar prato ou bebida" }).waitFor({ timeout: PRAZO }).catch(() => {
      throw new Falha("com ?lang=en a busca não ficou em português (\"Buscar prato ou bebida\")");
    });
    // Depois da hidratação o idioma seria trocado no cliente: espera a rede assentar e confere de novo.
    await pagina.waitForLoadState("networkidle");
    if (await pagina.getByRole("searchbox", { name: "Search dishes or drinks" }).count()) {
      throw new Falha("com ?lang=en o cardápio trocou para inglês; o MVP é só em português");
    }
    if (await pagina.getByRole("group", { name: "Dietas" }).count() === 0) {
      throw new Falha("com ?lang=en o filtro de dietas não ficou em português");
    }
    if (await pagina.getByLabel(/^(Idioma|Language)$/).count()) {
      throw new Falha("o seletor de idioma apareceu no cabeçalho; o MVP é só em português");
    }
    const lang = await pagina.evaluate(() => document.documentElement.lang);
    if (lang !== "pt-BR") throw new Falha(`com ?lang=en o <html lang> ficou "${lang}", esperado "pt-BR"`);
    await conferirSemErro(pagina, erros, "?lang=en");
    return "?lang=en e navegador em inglês continuam em português, sem seletor de idioma";
  } finally {
    await contexto.close();
  }
}

/** Abre o cardápio pela URL do QR numa aba nova e diz se "Chamar garçom" apareceu. */
async function temChamarGarcom(navegador, consulta) {
  const contexto = await navegador.newContext();
  const erros = [];
  try {
    const pagina = vigiar(await contexto.newPage(), erros);
    await pagina.goto(`${BASE}/${SLUG}?${consulta}`);
    await pagina.getByText(`Mesa ${MESA}`, { exact: true }).first().waitFor({ timeout: PRAZO });
    const botao = pagina.getByRole("button", { name: "Chamar garçom" });
    // O botão só aparece depois da consulta ao servidor: espera um pouco antes de dizer que não veio.
    const apareceu = await botao.waitFor({ timeout: 5000 }).then(() => true, () => false);
    await conferirSemErro(pagina, erros, `?${consulta}`);
    return apareceu;
  } finally {
    await contexto.close();
  }
}

/**
 * Caso 4: QR da mesa.
 * - Com CARDAPIO_SEGREDO_QR no ambiente (o mesmo do servidor), ou contra o servidor local
 *   (segredo de desenvolvimento): o token certo mostra "Chamar garçom".
 * - Num site hospedado sem o segredo, vira teste de segurança: um token forjado com o segredo de
 *   desenvolvimento NÃO pode mostrar o botão.
 * Nos dois modos, sem t o botão não aparece.
 */
async function casoGarcom(navegador) {
  const temSegredo = Boolean(process.env.CARDAPIO_SEGREDO_QR?.trim());
  const segredo = segredoDosQr({ ...process.env, NODE_ENV: "test" });
  const token = encodeURIComponent(gerarTokenMesa(SLUG, MESA, segredo));
  if (await temChamarGarcom(navegador, `mesa=${MESA}`)) throw new Falha(`?mesa=${MESA} sem t mostrou "Chamar garçom"`);
  if (temSegredo || LOCAL) {
    if (!await temChamarGarcom(navegador, `mesa=${MESA}&t=${token}`)) {
      throw new Falha(`?mesa=${MESA}&t=<token> não mostrou "Chamar garçom" (o CARDAPIO_SEGREDO_QR daqui é o mesmo do servidor? o demo tem chamados ligados?)`);
    }
    return `mesa ${MESA} com token mostra "Chamar garçom"; sem t, não`;
  }
  if (await temChamarGarcom(navegador, `mesa=${MESA}&t=${token}`)) {
    throw new Falha(`token forjado com o segredo de desenvolvimento mostrou "Chamar garçom": o servidor está sem CARDAPIO_SEGREDO_QR próprio`);
  }
  return `segurança: token forjado (segredo de dev) e link sem t NÃO mostram "Chamar garçom"`;
}

/** Caso 5: as imagens de compartilhamento do restaurante e de um prato são PNG. */
async function casoImagens(navegador) {
  const contexto = await navegador.newContext();
  try {
    const pagina = await contexto.newPage();
    await pagina.goto(`${BASE}/${SLUG}`);
    const [prato] = await linksDosCards(pagina);
    const tipos = [];
    for (const caminho of [`/${SLUG}/opengraph-image`, `${prato}/opengraph-image`]) {
      const resposta = await contexto.request.get(`${BASE}${caminho}`);
      const tipo = resposta.headers()["content-type"] ?? "";
      if (resposta.status() !== 200 || !tipo.startsWith("image/png")) {
        throw new Falha(`${caminho} respondeu ${resposta.status()} ${tipo || "sem content-type"}`);
      }
      tipos.push(caminho);
    }
    return `${tipos.join(" e ")} em image/png`;
  } finally {
    await contexto.close();
  }
}

/** Caso 6: áreas restritas sem sessão vão para o login, e credencial errada não abre sessão. */
async function casoAcesso(navegador) {
  const contexto = await navegador.newContext();
  const erros = [];
  try {
    const pagina = vigiar(await contexto.newPage(), erros);
    for (const caminho of ["/painel", "/plataforma", "/painel/qr-mesas"]) {
      await pagina.goto(`${BASE}${caminho}`);
      await pagina.waitForURL((url) => url.pathname === "/painel/entrar", { timeout: PRAZO }).catch(() => {
        throw new Falha(`${caminho} sem sessão não foi para /painel/entrar (ficou em ${pagina.url()})`);
      });
    }
    // E-mail que não existe (domínio reservado .invalid) e senha errada.
    await pagina.getByLabel("E-mail").fill(`ninguem-${Date.now()}@fumaca.invalid`);
    await pagina.getByLabel("Senha").fill("senha-errada-de-proposito");
    await pagina.getByRole("button", { name: "Entrar", exact: true }).click();
    await pagina.getByText("E-mail ou senha inválidos.", { exact: true }).waitFor({ timeout: PRAZO }).catch(() => {
      throw new Falha("login com credencial errada não mostrou \"E-mail ou senha inválidos.\"");
    });
    if ((await contexto.cookies()).some(({ name }) => name === "cardapio_sessao")) {
      throw new Falha("login com credencial errada criou o cookie cardapio_sessao");
    }
    if (new URL(pagina.url()).pathname !== "/painel/entrar") throw new Falha(`login errado saiu do /painel/entrar (${pagina.url()})`);
    await conferirSemErro(pagina, erros, "acesso");
    return "/painel, /plataforma e /painel/qr-mesas sem sessão vão para /painel/entrar; login errado mostra o erro e não cria sessão";
  } finally {
    await contexto.close();
  }
}

/** Caso 7: /api/saude responde JSON. Banco ou Blob com erro e 429 viram aviso, não falha. */
async function casoSaude(navegador) {
  const contexto = await navegador.newContext();
  try {
    const resposta = await contexto.request.get(`${BASE}/api/saude`);
    const tipo = resposta.headers()["content-type"] ?? "";
    if (!tipo.includes("application/json")) throw new Falha(`/api/saude respondeu ${resposta.status()} ${tipo || "sem content-type"}`);
    const corpo = await resposta.json();
    if (resposta.status() === 429) {
      avisos.push(`/api/saude no limite (429, Retry-After ${resposta.headers()["retry-after"]} s)`);
      return "429 (limite de chamadas), JSON";
    }
    if (corpo.banco?.situacao !== "ok") avisos.push(`/api/saude: banco ${corpo.banco?.situacao}`);
    if (corpo.armazenamento?.situacao !== "ok") avisos.push(`/api/saude: armazenamento ${corpo.armazenamento?.situacao}`);
    if (corpo.banco?.ultimaMigration !== corpo.banco?.migrationDoCodigo) {
      avisos.push(`/api/saude: migration aplicada ${corpo.banco?.ultimaMigration} ≠ do código ${corpo.banco?.migrationDoCodigo}`);
    }
    return `${resposta.status()} ok=${corpo.ok} versao=${corpo.versao} banco=${corpo.banco?.situacao} (${corpo.banco?.ultimaMigration}/${corpo.banco?.migrationDoCodigo}) `
      + `armazenamento=${corpo.armazenamento?.tipo}:${corpo.armazenamento?.situacao} segredoQr=${corpo.segredoQrConfigurado} siteUrl=${corpo.siteUrlConfigurada}`;
  } finally {
    await contexto.close();
  }
}

/** Casos na ordem; o 2 mexe no banco e desfaz no fim (só com credenciais ou no servidor local). */
const CASOS = [
  ["1 cards", casoCards],
  ["2 destaque", casoDestaque],
  ["3 idioma", casoIdioma],
  ["4 garçom", casoGarcom],
  ["5 imagens", casoImagens],
  ["6 acesso", casoAcesso],
  ["7 saúde", casoSaude],
];

/** Roda os casos pedidos (CARDAPIO_CASOS=1,2) ou todos, e sai com 1 se algum falhar. */
async function principal() {
  const pedidos = process.env.CARDAPIO_CASOS?.split(",").map((caso) => caso.trim()).filter(Boolean);
  const casos = pedidos?.length ? CASOS.filter(([nome]) => pedidos.includes(nome.split(" ")[0])) : CASOS;
  const resposta = await fetch(`${BASE}/${SLUG}`).catch(() => null);
  if (!resposta?.ok) {
    console.error(`FALHA: ${BASE}/${SLUG} não respondeu. Suba o servidor antes (docs/VALIDACAO.md, "Teste de fumaça no navegador").`);
    process.exit(1);
  }
  console.log(`Teste de fumaça em ${BASE}`);
  const navegador = await abrirNavegador();
  let falhas = 0;
  let pulados = 0;
  try {
    for (const [nome, caso] of casos) {
      const inicio = Date.now();
      try {
        const resumo = await caso(navegador);
        console.log(`OK    caso ${nome}: ${resumo} (${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
        for (const aviso of avisos.splice(0)) console.log(`      aviso: ${aviso}`);
      } catch (erro) {
        if (erro instanceof Pulado) {
          pulados += 1;
          console.log(`PULADO caso ${nome}: ${erro.message}`);
          continue;
        }
        falhas += 1;
        const mensagem = erro instanceof Falha ? erro.message : (erro?.message ?? String(erro)).split("\n")[0];
        console.log(`FALHA caso ${nome}: ${mensagem}`);
      }
    }
  } finally {
    await navegador.close();
  }
  const pulou = pulados ? `, ${pulados} pulado${pulados > 1 ? "s" : ""}` : "";
  console.log(falhas ? `${falhas} de ${casos.length} casos falharam${pulou}.` : `${casos.length - pulados} casos ok${pulou}.`);
  process.exitCode = falhas ? 1 : 0;
}

await principal();
