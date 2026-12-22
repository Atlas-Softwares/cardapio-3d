# Auditoria de usabilidade — Cardápio 3D

Revisão das views do worktree e dos registros de navegador de 05/12/2026 (`teste/integracao`, `345a2c4`). O cliente usa o cardápio a 390 × 844 px, às vezes com uma mão. O painel atende a quem cadastra e mantém os pratos sem formação técnica. Os prints 13 e 14 antecedem a correção de estilo do painel. Os achados de teclado e tecnologia assistiva abaixo vêm da leitura do código. Câmera, ancoragem e escala física exigem testes em aparelhos reais.

## Cardápio

| # | Onde (arquivo:linha ou print) | Problema | Por que atrapalha | Sugestão | Severidade |
|---|---|---|---|---|---|
| C1 | `cabecalho-restaurante.tsx:27–32`, print 02 | A altura fixa e o truncamento cortam “Restaurante De…” a 390 px. | O cliente pode ter dificuldade para confirmar que abriu o cardápio da mesa certa. | Deixar o nome quebrar em duas linhas e preservar o QR clicável à direita. Fazer o deslocamento das categorias acompanhar a altura do cabeçalho. | média |
| C2 | `card-produto.tsx:35`, print 02 | “Ver em 3D” parece uma ação independente, mas faz parte do link para o produto. | Cria a expectativa de que o modelo abrirá direto. | Usar “Disponível em 3D” como selo e reservar “Ver em 3D” para a ação na página do prato. | média |
| C3 | `cardapio-interativo.tsx:42–52,71–95`, prints 03 e 07 | O filtro e o resultado têm semântica acessível, mas a navegação horizontal e os cabeçalhos fixos exigem conferir se o foco permanece à vista. | Quem usa teclado pode perder o controle ativo atrás do cabeçalho ou fora da faixa. | Aplicar foco de marca a filtros, links e cartões. Validar Tab, Shift+Tab e âncoras com ampliação; manter o anúncio de resultados e a ação de limpar busca. | média |
| C4 | `esqueletos.tsx:6–13,41–42` | Os esqueletos usam `animate-pulse` sem condição de movimento reduzido no componente. | A pulsação contínua pode incomodar durante a espera. | Usar animação sob preferência de movimento e preservar o aviso de carregamento já existente. | baixa |

## Produto/3D

| # | Onde (arquivo:linha ou print) | Problema | Por que atrapalha | Sugestão | Severidade |
|---|---|---|---|---|---|
| P1 | `visualizador-3d.tsx:17,82–94`, relatório 3a e observações | “Ver em 3D” mede 40 px. “Tentar novamente” herda o mesmo estilo. | Aumenta a chance de errar o toque e dificulta repetir a ação com uma mão. | Dar 52 px à ação principal e garantir 44 px para ações secundárias. | alta |
| P2 | `visualizador-3d.tsx:17,57–68` | O botão de AR usa `rounded-md` e texto branco fixo sobre a cor primária configurável. | Uma cor primária clara pode deixar o rótulo ilegível. | Usar os tokens de raio, fundo, texto sobre a primária e foco. Conferir as três marcas. | alta |
| P3 | `produto-view.tsx:28–35`, `visualizador-3d.tsx:57–68`, prints 08–09 | O acesso ao 3D exige rolar até depois da capa e da descrição. Quando disponível, a ação de AR fica no canto do visualizador. | O fluxo central fica difícil de encontrar e fora do alcance confortável do polegar. | Levar “Ver em 3D” para perto do resumo e colocar “Ver na minha mesa” em barra inferior de 52 px. Reservar espaço para o conteúdo e para a área segura do aparelho. | alta |
| P4 | `visualizador-3d.tsx:82–101` | Ao carregar ou tentar de novo, o botão focado sai da tela. Há progresso com nome acessível, alerta de erro e aviso de indisponibilidade, mas falta gestão explícita do foco nessa transição. | O leitor de tela pode perder a referência, especialmente ao ficar pronto. | Anunciar “Carregando o prato em 3D” e “Prato pronto” uma vez. Encaminhar foco ao título da etapa ou à ação de recuperação quando o controle acionado desaparecer. | média |
| P5 | `visualizador-3d.tsx:50–51,68,97–101`, print 09 | A entrada em AR não explica câmera, localização da mesa ou volta ao cardápio. | Quem nunca usou a função pode fechar a experiência ao receber a permissão da câmera. | Oferecer “Como funciona” com três passos e manter o 3D disponível quando a câmera não puder abrir. | média |

## Painel

| # | Onde (arquivo:linha ou print) | Problema | Por que atrapalha | Sugestão | Severidade |
|---|---|---|---|---|---|
| A1 | `entrar-view.tsx:17–28`, relatório 5b e bug 3 | A senha incorreta apaga o e-mail preenchido. | O operador precisa repetir a digitação a cada tentativa. | Preservar o e-mail retornado pela ação, limpar a senha e manter o alerta próximo ao formulário. | média |
| A2 | `categorias-view.tsx:47–52`, `produtos-view.tsx:171–178`, relatório 5f | A exclusão é imediata, inclusive para produtos. | Um toque acidental pode apagar um cadastro e exigir retrabalho. | Pedir confirmação com o nome do item, ação padrão “Cancelar” e retorno de foco previsível. | alta |
| A3 | `produtos-view.tsx:92–136`, prints 16–17 | Foto, dados, medidas, upload, resultado de escala e teste aparecem no mesmo formulário. | O operador precisa descobrir a ordem e a diferença entre passos obrigatórios e opcionais. | Dividir em Foto e dados → Medidas → Modelo 3D → Testar no celular. Preservar valores ao navegar e sinalizar quando o produto pode ficar só com foto. | alta |
| A4 | `produtos-view.tsx:156–178`, print 18 | A lista apresenta nome, preço e ações sem informar a situação do 3D. | É preciso abrir cada produto para descobrir o que falta. | Mostrar “Só foto”, “Ajustar medidas”, “Teste pendente” ou “Testado no celular”, com ação “Editar” para cada item. | média |
| A5 | Print 13 e relatório 5d, bug 1 | Na revisão testada, os campos de login ficaram visualmente indistintos. O worktree atual usa classes com borda e altura mínima em `classes-painel.ts:16–18`. | Sem o limite visível dos campos, iniciar a sessão vira tentativa e erro. | Retestar o login após a correção, incluindo borda, foco, rótulos e contraste. | alta |

## Editor 3D

| # | Onde (arquivo:linha ou print) | Problema | Por que atrapalha | Sugestão | Severidade |
|---|---|---|---|---|---|
| E1 | `editor-modelo-3d.tsx:52–82,105–125`, prints 16–17 | O texto principal usa GLB, USDZ, tolerância e eixo. | Quem faz o cadastro pode entender o arquivo exigido, mas não o papel de cada formato nem como corrigir uma reprovação. | Usar “Arquivo 3D do prato” e “Arquivo para iPhone (opcional)”. Manter extensão, limite e tabela de tolerância em detalhes técnicos. | média |
| E2 | `editor-modelo-3d.tsx:89–138`, print 17 | O controle de exibição aparece antes do diagnóstico. A reprovação pede corrigir a escala, mas a comparação de 28 cm cadastrados com 10 cm no arquivo fica na tabela. | Quem lê de cima para baixo encontra um controle bloqueado antes de saber qual medida ajustar. | Exibir o resumo primeiro, como “Largura: cadastrada 28 cm, encontrada 10 cm”. Orientar a medir o prato servido, corrigir o cadastro se estiver errado ou trocar o arquivo se o modelo estiver fora de escala. | alta |
| E3 | `editor-modelo-3d.tsx:105–138`, print 16 | O resultado do arquivo e a confirmação no celular aparecem na mesma região. | “Escala conferida” pode ser lida como validação da câmera e do tamanho real. | Mostrar “Medidas conferidas no arquivo” e “Teste no celular pendente” em estados distintos. Ensinar a comparar com o prato físico antes de marcar como testado. | alta |
| E4 | `teste-no-celular.tsx:39–47` | O título expansível e o link técnico têm foco visível, mas não têm área mínima definida. | No celular, é fácil errar a área de toque justamente na abertura do teste. | Dar 44 px ao título e apresentar “Abrir produto no celular” como ação, acompanhada de QR e alternativa em caso de falha. | média |
| E5 | `editor-modelo-3d.tsx:51–87` | O upload já tem nomes e descrições, aviso de leitura e alerta de erro. A explicação do estado sem arquivo fica no texto auxiliar da extensão. | Quem só quer cadastrar a foto pode achar que precisa conseguir o modelo antes de salvar. | Exibir “Este produto aparece com foto” como estado inicial e colocar “Adicionar arquivo 3D” ao lado. Manter os anúncios de leitura e erro. | baixa |
