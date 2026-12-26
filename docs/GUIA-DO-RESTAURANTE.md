# Guia do restaurante

Passo a passo para quem cuida do cardápio no dia a dia: entrar no painel, cadastrar os pratos, criar o 3D, conferir o tamanho no celular e acompanhar mesas, chamados e estatísticas. Os nomes em **negrito** são os botões e campos que aparecem na tela.

O cardápio está em português. As traduções para inglês e espanhol já existem no sistema, mas estão desligadas nesta versão.

## 1. Primeiro acesso

1. Abra `/painel` no endereço do cardápio. Em **Entrar no painel**, use o **E-mail** cadastrado pelo suporte e a **Senha** temporária que você recebeu.
2. No primeiro acesso, a tela **Crie sua senha** pede uma senha nova, de 12 a 128 caracteres. Depois que você salva, a senha temporária para de funcionar.
3. Esqueceu a senha? Fale com o suporte do Cardápio 3D.

A barra lateral do painel tem: **Produtos**, **Categorias**, **Aparência do cardápio**, **Estatísticas**, **Chamados**, **Ver cardápio público** (abre em outra aba), **QR das mesas** e **Sair**.

## 2. Aparência do cardápio

Em **Aparência do cardápio** você ajusta o **Nome do restaurante**, a logo e as **Cores do tema** (primária e secundária). A **Prévia do cardápio** mostra o resultado na hora. Se aparecer o aviso de contraste baixo, escolha cores mais diferentes entre si: o texto precisa ficar legível no celular.

O **Link de avaliação do Google** é opcional e precisa ser um endereço HTTPS do Google. Com ele preenchido, o cardápio mostra o botão "Avalie no Google", com o QR Code, no canto superior direito. Salve em **Salvar aparência**.

## 3. Categorias

Em **Categorias**, preencha **Nome da categoria** e clique em **Salvar categoria**. Use **Subir** e **Descer** para mudar a ordem no cardápio. **Excluir** tira a categoria do cardápio na hora, e não dá para desfazer. Crie pelo menos uma categoria antes de cadastrar produtos.

## 4. Cadastrar um prato (4 etapas)

Em **Produtos**, clique em **Novo produto** ou em **Editar** ao lado de um prato. O cadastro tem 4 etapas, e dá para voltar a qualquer uma delas.

1. **Foto e dados**: nome, descrição, preço, categoria e **Foto de capa**. A foto aparece no cardápio mesmo quando o prato não tem 3D. Marque também as **Dietas** que o prato atende e o que ele **Contém** (alergênicos). Na dúvida sobre um ingrediente, marque: quem tem alergia confia nessa informação.
2. **Medidas do prato**: largura, profundidade e altura, em centímetros (veja a seção 5).
3. **Modelo 3D**: envie o arquivo, escaneie o prato ou crie o 3D a partir de uma foto (seções 6 e 7).
4. **Testar no celular**: confira no celular se o prato aparece no tamanho certo (seção 8).

Ao terminar, clique em **Salvar produto**. Um prato sem modelo 3D continua no cardápio, só com a foto.

## 5. Medir o prato servido

Monte o prato como ele chega à mesa, apoie-o numa mesa plana e use uma régua ou fita métrica. Meça o conjunto todo, prato e comida.

- **Largura**: a maior distância de um lado ao outro, olhando o prato de frente.
- **Profundidade**: a maior distância da frente até o fundo.
- **Altura**: da mesa até o ponto mais alto da comida.

Exemplo: um prato redondo de 28 cm de diâmetro, com comida até 4 cm de altura, fica com largura 28, profundidade 28 e altura 4. Se a comida passa da borda, meça até a ponta da comida.

## 6. Três jeitos de ter o prato em 3D

A etapa **Modelo 3D** oferece três caminhos. Escolha o mais prático para você.

### A. Escanear o prato com o celular (mais realista)

Abra **Escanear o prato com o celular** e siga os 4 passos da tela. Você vai precisar do celular, de uma régua e de uns 15 minutos.

**1. Prepare o prato**

- Deixe o **prato sozinho** na mesa: sem talheres, copos ou guardanapo encostados.
- Use luz difusa: perto de uma janela ou num dia nublado, sem sol direto e sem flash. Sol e flash deixam reflexos e sombras gravados no prato.
- Ponha o prato sobre um fundo com textura (madeira, toalha estampada). Superfícies lisas ou brilhantes confundem o app.
- Deixe espaço livre em volta da mesa para dar a volta inteira no prato.

**2. Escaneie com um app no celular**

- Use um app de **escaneamento 3D por fotos**. Há opções para Android e iPhone. Antes de instalar, confira na loja se o app **exporta em GLB**. Planos, limites e preços mudam: confira no app.
- Dê **2 voltas completas** em alturas diferentes: uma na altura do prato e outra de cima, inclinada.
- No modo de fotos, tire de **60 a 80 fotos**, com o prato inteiro no quadro e sem mexer nele.
- No app, recorte a mesa para sobrar só o prato. Os restos de mesa em volta aparecem no AR.
- Se o app tiver um processamento de maior qualidade, use-o. Demora mais, mas a textura sai melhor.

**3. Exporte o arquivo certo**

- Formato **GLB**. Ele vale para Android e iPhone: o iPhone usa um arquivo gerado a partir dele.
- **Sem compressão** Draco ou meshopt. Se a exportação tiver essa opção, deixe desligada: o painel recusa arquivos comprimidos assim.
- Texturas de até **2.048 pixels** e arquivo de até **15 MB**. Não reduza demais os polígonos, senão a comida perde volume.
- Se o app pedir a unidade, escolha **metros**. O tamanho exato você acerta no painel, no passo 4.

**4. Envie pelo celular e calibre**

1. Aponte a câmera do celular para o QR Code da tela e entre no painel com o mesmo e-mail e a mesma senha, porque o login do computador não passa para o celular.
2. No Modelo 3D do prato, toque em **Selecionar arquivo GLB** e escolha o arquivo exportado.
3. Meça o prato com a régua, de uma borda à outra passando pelo centro, e informe o **diâmetro real** em **Calibrar o tamanho**. Aplique e salve o produto (mais detalhes na seção 7).

Se o produto é novo, salve-o antes, mesmo sem modelo, para o QR Code abrir o prato direto no celular.

### B. Criar o 3D com uma foto do prato (mais rápido)

Use **Criar o 3D com uma foto do prato** quando não der para escanear. O resultado é um prato simples, no tamanho real, com a sua foto por cima. Funciona melhor com pratos redondos e baixos.

É uma **aproximação**: a comida não ganha o volume nem os detalhes reais. O painel mostra isso no prato ("3D aproximado") e recomenda trocar depois por um escaneamento (seção A) ou pelo arquivo 3D do fornecedor, para a escala e a aparência exatas.

1. Coloque o prato montado sobre a mesa, com luz clara e sem flash, e fotografe **bem de cima**, com o prato inteiro na foto.
2. Toque em **Tirar ou escolher a foto**.
3. Arraste na foto até o círculo ficar na borda do prato.
4. Informe as medidas reais, medidas com uma régua: **Diâmetro do prato (cm)**, **Altura do prato (cm)** e **Comida acima da borda (cm)**. Em pratos rasos, deixe a comida em 0.
5. Toque em **Gerar modelo 3D** e depois salve o produto.

Tudo é feito no próprio aparelho, sem custo.

### C. Arquivo feito por um fornecedor

Se um profissional vai preparar o modelo, entregue a ele o prato de referência, as três medidas e fotos de apoio. Peça:

- um **GLB** de até **15 MB**, com as texturas dentro do arquivo (até 2.048 pixels de lado);
- o modelo em **tamanho real, em metros**, com a base apoiada no chão do arquivo (um prato de 28 cm mede 0,28 m);
- se quiser, um **USDZ** para iPhone, com a mesma escala. Sem ele, o iPhone usa um arquivo gerado a partir do GLB.

Se o modelo veio de terceiros, guarde a autoria e a licença de uso. Os detalhes técnicos para quem prepara os arquivos estão em [Preparo de modelos 3D](MODELOS.md).

## 7. Conferir e calibrar o tamanho

Depois do envio aparece **Conferindo arquivo…**. O painel compara as medidas do arquivo com as que você cadastrou (**Você cadastrou** e **O arquivo tem**) e aceita até 2% de diferença em cada medida.

- Se o tamanho conferir, o "Ver na minha mesa" fica liberado.
- Se o modelo ficou maior ou menor que o prato, abra **Calibrar o tamanho**. Meça com a régua de uma borda à outra, passando pelo centro, e informe o **diâmetro real do prato** (ou a largura, se ele não for redondo). O painel ajusta o arquivo e confere de novo.
- **Mostrar “Ver na minha mesa” no cardápio** liga ou desliga a câmera para aquele prato. Com ela desligada, o cliente continua girando o prato em 3D na tela.
- **Remover modelo** deixa o prato só com a foto. **Remover USDZ** tira só o arquivo do iPhone.

Se o painel avisar que o arquivo expirou, escolha o arquivo de novo antes de salvar.

## 8. Testar no celular (leva 2 minutos)

Só no celular dá para ver se o prato aparece no tamanho certo na mesa. Na etapa **Testar no celular**:

1. **Abra o prato no celular**: aponte a câmera do celular para o QR Code do produto. O cardápio precisa estar num endereço HTTPS. Se o QR Code não aparecer, salve o produto primeiro.
2. **Toque em “Ver na minha mesa”**, permita a câmera, aponte para a mesa e coloque o prato virtual.
3. **Compare com o prato real**: ponha o prato de verdade ao lado. Os dois devem ter o mesmo tamanho. Ande em volta para ver se o prato virtual fica parado e apoiado na mesa.
4. Em **O tamanho bateu com o prato real?**, toque em **Testado no celular** se bateu ou em **Ficou diferente** se não bateu. Se ficou diferente, volte à calibração (seção 7).

Se puder, teste num Android (Chrome) e num iPhone (Safari). Em aparelhos que não abrem a câmera em 3D, o cliente vê um aviso e continua girando o prato na tela.

## 9. No dia a dia

Na lista de **Produtos**:

- **Marcar esgotado**: o prato aparece como esgotado, no fim da categoria, e volta sozinho no dia seguinte. Para devolvê-lo antes, use **Disponível de novo**.
- **Destacar**: o prato também aparece na seção Destaques do cardápio, sem sair da categoria. **Tirar destaque** o tira de lá.
- A etiqueta ao lado de cada prato diz como ele está: "Testado no celular", "Falta testar no celular", "Revise a escala", "Arquivo com problema", "Falta o modelo" ou "Só com foto".
- **Excluir prato** tira o prato do cardápio na hora, junto com a foto e o modelo, e não dá para desfazer.

As mudanças aparecem no cardápio assim que você salva.

## 10. Mesas e "Chamar garçom"

1. Em **Chamados**, na **Configuração das mesas**, informe a **Quantidade de mesas** (de 1 a 999), marque **Permitir chamados no cardápio** e clique em **Salvar configuração**.
2. Em **QR das mesas**, imprima os cartões. Há um cartão por mesa, e você escolhe 1, 2 ou 4 por folha. Cada QR abre o cardápio já com o número da mesa.
3. Quem lê o QR vê "Mesa N" no topo do cardápio e pode chamar o garçom ou pedir a conta.
4. Os pedidos chegam em **Chamados**, na **Fila de atendimento**, e o total de chamados abertos aparece na barra lateral. Depois de atender, marque o chamado como atendido.

Use só os cartões impressos pelo painel. O QR de cada mesa tem uma assinatura que impede alguém de chamar o garçom de uma mesa onde não está. Se a página avisar que os QRs saíram sem assinatura, fale com o suporte antes de imprimir.

## 11. Horário de funcionamento

1. Em **Aparência do cardápio**, marque **Mostrar “Aberto agora” ou “Fechado” no cardápio**. Os 7 dias aparecem com 11:00 às 23:00, para você ajustar.
2. Desmarque os dias em que a casa não abre e informe, nos outros, a hora de abrir e a de fechar, no horário de Brasília. Depois clique em **Salvar aparência**.
3. Fecha depois da meia-noite? Coloque, por exemplo, 18:00 às 02:00: a madrugada conta como parte do turno do dia anterior. A mesma hora para abrir e para fechar quer dizer 24 horas.

Com o horário salvo, o topo do cardápio mostra "Aberto agora · fecha às 23:00" ou "Fechado · abre amanhã às 11:00", e o aviso muda sozinho na hora de abrir e na de fechar. Fora do horário, o botão "Chamar garçom" some do cardápio, e um chamado enviado nessa hora é recusado. Para voltar ao jeito antigo, desmarque a opção e salve: sem horário, o cardápio não mostra se está aberto e o garçom funciona o tempo todo.

## 12. Estatísticas

Em **Estatísticas**, escolha **Últimos 7 dias** ou **Últimos 30 dias**. Para cada prato aparecem:

- **Visualizações**: quantas vezes a página do prato foi aberta;
- **Aberturas do 3D** e a **Taxa de abertura 3D** (as aberturas divididas pelas visualizações);
- **Toques em Ver na minha mesa**;
- quantas vezes o aparelho do cliente não conseguiu abrir a câmera em 3D.

Os dados são anônimos e contados por dia, no horário de Brasília. **Baixar planilha (CSV)** gera um arquivo que abre no Excel.

O que o cardápio guarda sobre os clientes (câmera, estatísticas, chamados do garçom, cookies) está explicado na página `/privacidade`, que o cliente abre pelo link **Privacidade e uso de dados**, no fim do cardápio. Se um cliente perguntar sobre os dados dele, indique essa página.

## 13. Quando algo não sai como esperado

- **"Ver na minha mesa" não aparece no prato**: confira se o prato tem modelo, se **Mostrar “Ver na minha mesa” no cardápio** está ligado e se o tamanho foi conferido. Em aparelhos sem AR, o botão não aparece de propósito.
- **O prato aparece grande ou pequeno demais**: meça de novo e use **Calibrar o tamanho** (seção 7).
- **O 3D não carrega no celular do cliente**: o cardápio avisa e oferece **Tentar de novo**. Se a internet estiver lenta, o aviso diz isso. Sem internet, o 3D carrega sozinho quando a conexão volta. A foto e as medidas continuam na página o tempo todo.
- **O arquivo foi recusado**: o painel aceita GLB de até 15 MB, sem compressão Draco ou meshopt. Exporte de novo sem compressão e com texturas menores.
- **"Chamar garçom" não aparece**: confira se **Permitir chamados no cardápio** está ligado, se o cliente leu o QR impresso pelo painel e se a casa está dentro do **Horário de funcionamento** (fora dele, o botão some de propósito; seção 11).
