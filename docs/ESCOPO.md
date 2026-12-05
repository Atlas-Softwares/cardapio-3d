# Escopo — Cardápio digital white-label com realidade aumentada

> Documento de escopo enviado pelo cliente (04/12/2026). **Prioridade sobre qualquer outro prompt.**
> Todo agente lê este arquivo antes de começar uma tarefa.

O produto é um CARDÁPIO DIGITAL WHITE-LABEL COM REALIDADE AUMENTADA.

A funcionalidade central é permitir que o cliente visualize o prato
em 3D, pela câmera do celular, posicionado sobre a mesa e em escala
real, para entender sua aparência e tamanho antes de consumir.

Essa funcionalidade faz parte da primeira versão. Não é uma melhoria
futura nem um efeito decorativo.

Preservar os requisitos de white-label, painel administrativo,
categorias, produtos e QR Code clicável de avaliação no Google.

## 1. Experiência principal

Fluxo:
- O cliente acessa o cardápio web.
- Escolhe um produto.
- Consulta foto, descrição, preço e visualização 3D interativa.
- Toca em “Ver na minha mesa”.
- Inicia a experiência de realidade aumentada compatível com o aparelho.
- Autoriza o uso da câmera quando solicitado.
- Aponta para uma superfície horizontal.
- Posiciona o modelo do prato sobre a mesa.
- Move o celular para observar o prato de diferentes ângulos.
- Retorna ao cardápio para continuar navegando.

O prato deve permanecer ancorado na superfície enquanto o cliente
movimenta o celular.

Não considerar como implementação de AR:
- Uma foto sobreposta à câmera.
- Um vídeo do prato.
- Um modelo giratório com fundo transparente.
- Uma animação que não detecta e acompanha a superfície.

## 2. Abordagem técnica

Avaliar e priorizar @google/model-viewer para:
- Visualização 3D dentro da página.
- Entrada em AR usando WebXR, Scene Viewer ou Quick Look,
  conforme compatibilidade.

Consultar a documentação oficial atual:
- https://modelviewer.dev/
- https://modelviewer.dev/examples/augmentedreality/
- https://developers.google.com/ar/develop/scene-viewer
- https://developer.apple.com/augmented-reality/quick-look/

Trabalhar com:
- GLB para o visualizador web e caminhos compatíveis no Android.
- USDZ para o caminho do iPhone, validando exportação e equivalência.
- HTTPS no ambiente de teste de AR e em produção.

O acesso começa pelo site, sem exigir um aplicativo próprio do
restaurante. Alguns dispositivos podem abrir um visualizador nativo
do sistema. Não prometer que toda a experiência ocorrerá dentro
da página em qualquer aparelho.

Detectar suporte e tratar falhas de abertura.
Em aparelhos incompatíveis, oferecer visualização 3D na página
e explicar de forma breve que AR não está disponível.

## 3. Tamanho real

Este é um requisito de aceitação.

Cada modelo deve representar as dimensões físicas do prato servido,
incluindo recipiente e porção quando fizerem parte da representação.

Exemplo:
Se o prato físico possui 28 cm de diâmetro, seu modelo deve ser
preparado para representar 28 cm na experiência AR.

- Padronizar unidades e escala na preparação dos arquivos.
- Registrar largura, profundidade e altura reais no cadastro.
- Conferir as dimensões do modelo contra as medidas cadastradas.
- Garantir escala equivalente entre GLB e USDZ.
- Configurar escala fixa em AR, como ar-scale="fixed".
- Permitir posicionar e girar sem alterar o tamanho.
- Preparar a origem do modelo para apoiar corretamente na mesa.

Somente preencher medidas no banco não calibra o arquivo 3D.
A escala precisa estar aplicada corretamente aos arquivos publicados.

Não prometer precisão absoluta: validar o resultado em aparelhos
reais comparando o objeto virtual com um prato físico medido.

## 4. Modelos dos alimentos

O desenvolvimento da aplicação e a produção dos modelos 3D são
duas partes distintas da entrega.

Não presumir que uma única foto permite reconstruir fielmente
a comida em 3D ou determinar suas medidas reais.

Preparar um fluxo para receber modelos produzidos por:
- Digitalização/fotogrametria.
- Modelagem 3D.
- Fornecimento de arquivos já preparados pelo restaurante.

Para a demonstração, utilizar pelo menos um modelo 3D de alimento
com licença adequada, informando sua origem e que é demonstrativo.

Não apresentar um alimento genérico como reprodução fiel do prato
real de um restaurante.

Se não houver um modelo apropriado disponível, entregar a integração
funcional com um recurso de teste identificado e registrar a produção
do modelo do alimento como dependência. Não fingir que ela foi concluída.

## 5. Painel administrativo

Adicionar a cada produto:
- Foto de capa.
- Arquivo GLB.
- Arquivo USDZ, quando utilizado.
- Largura, profundidade e altura físicas.
- Estado de validação da escala.
- Opção para habilitar ou desabilitar AR.
- Prévia 3D.
- Orientações para testar no celular.

Permitir atualizar modelos sem alterar código.

Separar arquivos por restaurante e aplicar as mesmas regras de
autorização usadas para os demais dados.

Validar tamanho, formato e carregamento dos arquivos.
Não habilitar AR publicamente para um produto sem modelo utilizável.

Produtos sem modelo continuam disponíveis no cardápio com fotos.

## 6. Desempenho e aparência

- Carregar uma imagem de capa antes do modelo.
- Carregar modelos sob demanda, sem baixar todos os pratos ao abrir.
- Mostrar progresso de carregamento e opção de tentar novamente.
- Otimizar geometria e texturas preservando a aparência da comida.
- Validar compatibilidade das otimizações nos visualizadores escolhidos.
- Evitar modelos flutuando, atravessando a mesa ou com escala incorreta.

## 7. QR Code de avaliação

Manter o QR Code clicável no canto superior direito do cardápio web,
levando ao link de avaliação do restaurante no Google.

Esse QR Code é independente da ativação de AR.

Não exigir a presença do cabeçalho web dentro de visualizadores nativos
como Quick Look ou Scene Viewer. Ao retornar ao cardápio, o acesso à
avaliação deve continuar disponível.

## 8. Ordem de execução dos agentes

Antes de construir todo o painel, desenvolver uma prova funcional:
produto → modelo 3D → “Ver na minha mesa” → posicionamento em AR.

Validar esse fluxo e a estratégia de escala antes de expandir o sistema.

Distribuir uma responsabilidade específica para integração 3D/AR e
preparação dos arquivos. Depois integrar cardápio, administração e
white-label ao fluxo validado.

## 9. Critérios de aceitação

- O produto abre em 3D no cardápio.
- O botão de AR inicia a experiência em dispositivos compatíveis.
- O prato fica posicionado sobre uma superfície horizontal.
- É possível observá-lo de diferentes ângulos movendo o celular.
- A escala corresponde às dimensões físicas definidas e está travada.
- GLB e USDZ representam o mesmo tamanho.
- Aparelhos incompatíveis continuam acessando o cardápio e o modelo 3D.
- O administrador consegue substituir o modelo sem editar código.
- A identidade e os arquivos permanecem isolados por restaurante.
- O link e o QR Code de avaliação continuam funcionando.

Registrar separadamente (em `docs/VALIDACAO.md`):
- Testes automatizados.
- Testes no navegador.
- Testes físicos realizados em Android e iPhone.
- Testes físicos ainda pendentes.

Não declarar câmera, ancoragem ou escala real como validadas apenas
porque o build passou ou o modelo apareceu no navegador desktop.
