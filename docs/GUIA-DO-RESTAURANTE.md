# Guia do restaurante

## Entrar no painel e cadastrar o prato

1. Abra `/painel` no endereço do seu cardápio. Se aparecer **Entrar no painel**, informe o **E-mail** e a **Senha** da conta do restaurante e clique em **Entrar**. Confira o nome do restaurante no topo.
2. Em **Identidade**, você pode ajustar nome, logo e cores. Confira a **Prévia do cardápio** e salve em **Salvar identidade**. O **Link de avaliação do Google** é opcional e aceita um endereço HTTPS do Google. O QR dessa seção abre a avaliação.
3. Em **Categorias**, preencha **Nome da categoria** e clique em **Salvar categoria**. Use **Subir** e **Descer** para ajustar a ordem.
4. Em **Produtos**, clique em **Novo produto** ou em **Editar** ao lado do prato. Preencha **Nome do produto**, **Descrição**, **Preço (R$)**, **Categoria** e **Foto de capa**. A foto é usada no cardápio mesmo quando o produto está sem 3D.

Nesta versão de demonstração, **Salvar produto**, **Salvar categoria** e **Salvar identidade** gravam as alterações no painel deste navegador. Fotos, logos e modelos selecionados do computador ficam disponíveis durante a sessão da página. A página pública usa o catálogo de demonstração publicado pela equipe. Para colocar um arquivo novo no ar, combine a publicação com a equipe e confira a versão publicada antes do teste no celular.

## Medir o prato servido

Monte o prato como ele chega à mesa. Inclua o recipiente e a porção nas medidas quando ambos aparecem no modelo. Apoie o prato em uma mesa plana e use uma régua ou fita métrica.

- **Largura (cm)** é a maior distância de um lado ao outro, olhando o prato de frente.
- **Profundidade (cm)** é a maior distância da frente até o fundo.
- **Altura (cm)** é a distância da superfície da mesa até o ponto mais alto do conjunto.

Um prato redondo de referência, com diâmetro de 28 cm e altura de 2,5 cm, fica com largura 28, profundidade 28 e altura 2,5. Se a comida ultrapassa a borda ou fica mais alta que o recipiente, meça até a extremidade da porção. Passe as três medidas a quem vai preparar o modelo e preencha os mesmos valores em **Medidas físicas** no painel.

## Preparar os arquivos

Entregue ao fornecedor o prato de referência, as três medidas e fotos de apoio. Para fotogrametria, inclua uma referência de tamanho conhecida. Se o modelo veio de terceiros, registre a autoria, a licença de publicação e a origem. Identifique peças genéricas como demonstrativas.

- Peça um **GLB 2.0** de até **15 MB**, com cena estática, geometria e texturas dentro do próprio arquivo. Cada lado das texturas pode ter até **2.048 pixels**. Peça exportação sem Draco, meshopt ou KTX2.
- Peça a exportação do GLB em metros, em tamanho real, com a base centralizada e apoiada no plano da mesa. Um prato de 28 cm deve medir 0,28 m no arquivo.
- Se houver um **USDZ** próprio para iPhone, peça a mesma versão do modelo, com a mesma escala, orientação e base, também com até **15 MB**. Quando o produto publicado tem só GLB, o visualizador gera o arquivo para o Quick Look a partir dele.

Os comandos de medição, calibração e validação para a equipe que prepara os arquivos estão em [Preparo de modelos 3D](MODELOS.md).

## Selecionar e conferir o modelo no painel

1. Em **Produtos**, abra a ficha e preencha as três **Medidas físicas**. Em **Modelo 3D**, clique em **Selecionar arquivo GLB** ou **Trocar arquivo GLB**. Aguarde **Conferindo arquivo…**.
2. Em **Conferência de escala**, compare **Cadastro** e **Arquivo**. A tabela que aparece para o GLB selecionado aceita até **2% de diferença por eixo**. Se algum eixo falhar, reveja as medidas do prato e peça nova calibração ao fornecedor. O painel compara valores, e o tamanho do modelo é ajustado no arquivo de origem.
3. Se você recebeu um USDZ, clique em **Selecionar USDZ opcional** depois de escolher o GLB e anexe o par correspondente. A seleção verifica o pacote, e a escala do USDZ é conferida no iPhone. Ao trocar o GLB, selecione de novo o USDZ correspondente, pois a troca limpa o anterior e desliga a opção de AR.
4. Na **Prévia 3D**, clique em **Ver em 3D** para conferir o carregamento, a orientação e a aparência do modelo. Com um modelo utilizável e medidas preenchidas, **Mostrar “Ver na minha mesa” no cardápio** é o controle de AR do cadastro. Se mudar as medidas, refaça a conferência e revise esse controle. Use **Salvar produto** para gravar o cadastro local.
5. Se quiser manter o produto apenas com a foto, use **Remover modelo** e salve. Para retirar só o arquivo de iPhone, use **Remover USDZ**.

**Escala conferida no arquivo 3D** indica a comparação das medidas do GLB. **Escala ainda em conferência** pede verificação, inclusive quando há um USDZ recém-selecionado. **Escala reprovada** exige corrigir a divergência. Reserve **Conferi em um celular com um prato real medido** para depois do teste físico descrito abaixo.

## Testar em um celular

1. No editor, expanda **Testar no celular**. Leia o QR com a câmera ou use **Abrir página pública do produto**. A página precisa estar acessível por HTTPS no celular. Para um produto cadastrado só no painel local, peça à equipe o endereço da versão publicada.
2. Confira se a página pública está usando a versão do arquivo que você quer testar. Em um Android compatível com AR, abra o produto no Chrome. Em um iPhone compatível, abra no Safari e teste pelo Quick Look, inclusive com o USDZ próprio quando houver.
3. Toque em **Ver na minha mesa**, permita o acesso à câmera quando solicitado e aponte para uma mesa plana bem iluminada. Posicione o modelo ao lado do prato real que você mediu.
4. Compare tamanho e altura. Observe se a base encosta na mesa e mova o celular ao redor para ver se o prato permanece no lugar. Tente redimensionar com dois dedos para conferir a escala fixa. Volte ao cardápio e verifique se o produto e o QR de avaliação continuam acessíveis.
5. Anote a data, o aparelho, o navegador, o produto, a versão do arquivo, as medidas comparadas e o que aconteceu com o apoio, a ancoragem e a escala. Se a comparação der certo, marque **Conferi em um celular com um prato real medido** no editor e salve. Registre o resultado de cada aparelho separadamente com a equipe, seguindo [Validação](VALIDACAO.md).

Se **Ver na minha mesa** estiver ausente, confira a versão publicada, a opção de AR, o estado da escala e a compatibilidade do aparelho. Em aparelhos sem AR, o cliente pode usar **Ver em 3D** na página quando há um modelo disponível.
