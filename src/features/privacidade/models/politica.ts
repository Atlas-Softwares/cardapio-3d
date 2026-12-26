// Texto da política de privacidade do cardápio (LGPD), em linguagem simples.
// Descreve só o que o código faz hoje: se um dado novo passar a ser coletado,
// esta página precisa mudar junto.

/** Uma seção da política: título e parágrafos. */
export type SecaoPolitica = {
  /** Âncora da seção (id no HTML). */
  id: string;
  /** Título curto da seção. */
  titulo: string;
  /** Parágrafos, na ordem. */
  paragrafos: string[];
};

/** Política montada para a página. */
export type PoliticaPrivacidade = {
  /** Quem responde pelos dados (nome do restaurante ou texto genérico). */
  responsavel: string;
  /** Seções na ordem de leitura. */
  secoes: SecaoPolitica[];
};

/** Data da última revisão do texto, mostrada no fim da página. */
export const ATUALIZADA_EM = "22 de dezembro de 2026";

/**
 * Nome de quem responde pelos dados, a partir dos restaurantes do banco.
 * DECISÃO: com um restaurante só (MVP), ele é o responsável; com vários, cada um
 * responde pelo seu cardápio. Nada é inventado: sem restaurante, fica o texto genérico.
 */
export function nomeResponsavel(nomes: string[]): string {
  return nomes.length === 1 ? nomes[0] : RESPONSAVEL_GENERICO;
}

/** Texto usado quando não há um único restaurante no banco. */
export const RESPONSAVEL_GENERICO = "o restaurante que você está visitando";

/** Junta "de" ao responsável sem erro de português ("de o restaurante" vira "do restaurante"). */
export function deResponsavel(responsavel: string): string {
  return responsavel.startsWith("o ") ? `do ${responsavel.slice(2)}` : `de ${responsavel}`;
}

/** Monta as seções da política com o nome do restaurante responsável. */
export function montarPolitica(nomesRestaurantes: string[]): PoliticaPrivacidade {
  const responsavel = nomeResponsavel(nomesRestaurantes);
  const de = deResponsavel(responsavel);
  return {
    responsavel,
    secoes: [
      {
        id: "quem-cuida",
        titulo: "Quem cuida dos seus dados",
        paragrafos: [
          `Este cardápio digital é ${de}, que usa o Cardápio 3D para mostrar os pratos. É ${responsavel} quem responde pelos dados tratados aqui, como manda a Lei Geral de Proteção de Dados (Lei 13.709/2018).`,
          "Para ver o cardápio você não precisa criar conta nem informar nome, telefone, e-mail ou localização.",
        ],
      },
      {
        id: "camera",
        titulo: "Câmera (Ver na minha mesa)",
        paragrafos: [
          "A câmera só abre quando você toca em “Ver na minha mesa”, e o celular pede a sua permissão antes. Ela serve para colocar o prato em 3D sobre a sua mesa.",
          "A imagem da câmera fica no seu aparelho: o app de realidade aumentada do celular (Android ou iPhone) ou o próprio navegador cuida dela. Nós não gravamos nem recebemos fotos ou vídeos.",
        ],
      },
      {
        id: "estatisticas",
        titulo: "Estatísticas anônimas",
        paragrafos: [
          "Contamos, por prato e por dia, quantas vezes ele foi aberto, quantas vezes o 3D e a realidade aumentada foram usados e quantas vezes a realidade aumentada não funcionou no aparelho.",
          "Cada contagem guarda só o prato, o tipo de ação e o dia. Não guarda quem você é, o seu aparelho nem o seu endereço de internet. O restaurante usa esses números para saber quais pratos chamam atenção.",
        ],
      },
      {
        id: "garcom",
        titulo: "Chamar o garçom",
        paragrafos: [
          "Quando você chama o garçom ou pede a conta pelo QR da mesa, guardamos o número da mesa, o pedido e o horário, para a equipe atender. Nada que identifique você é enviado.",
        ],
      },
      {
        id: "abuso",
        titulo: "Proteção contra abuso",
        paragrafos: [
          "Para impedir envios em massa, contamos quantos pedidos chegam do mesmo endereço de internet (IP) em pouco tempo. O IP não é guardado: fica só uma versão embaralhada, que muda todo dia e é apagada quando o prazo da contagem termina.",
        ],
      },
      {
        id: "cookies",
        titulo: "Cookies e dados no navegador",
        paragrafos: [
          "O cardápio não usa cookies de propaganda nem de rastreamento.",
          "No seu navegador ficam só lembretes simples: o idioma escolhido, a mesa do QR, se você já viu as instruções da realidade aumentada e quais pratos já foram contados nesta aba, para não contar a mesma visita duas vezes. Você pode apagá-los limpando os dados do site no navegador.",
          "O painel do restaurante usa um cookie de sessão, necessário para manter a equipe conectada. Ele dura até 7 dias e é apagado ao sair. Das contas da equipe guardamos nome, e-mail e a senha embaralhada (nunca a senha em si).",
        ],
      },
      {
        id: "direitos",
        titulo: "Seus direitos",
        paragrafos: [
          "Pela LGPD, você pode pedir para saber quais dados existem sobre você, corrigi-los ou apagá-los. Como o cardápio não identifica quem o usa, normalmente não há dado ligado a você.",
          `Para qualquer pedido ou dúvida, fale com a equipe ${de}. Se não for atendido, você pode procurar a Autoridade Nacional de Proteção de Dados (ANPD).`,
        ],
      },
    ],
  };
}
