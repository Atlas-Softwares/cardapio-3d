# Preparo de modelos 3D

O GLB usa metros e Y para cima. A caixa envolvente da cena principal é medida em coordenadas de mundo. A largura é X, a profundidade é Z e a altura é Y. O centro da base fica na origem, com os pontos mais baixos em Y = 0, para o modelo apoiar na mesa.

## Entrada e publicação

1. Receba um GLB 2.0 autocontido de fotogrametria, modelagem ou do restaurante. Peça unidade de origem, orientação, largura, profundidade e altura reais em centímetros, autoria e licença de publicação. Para fotogrametria, peça a referência usada para obter escala. Para modelagem, peça as medidas do objeto de referência. Para arquivos prontos, peça também o USDZ, quando disponível, e confirme que veio da mesma versão do modelo.
2. Meça o prato servido, incluindo recipiente e porção quando ambos aparecerem no modelo. Oriente a cena estática com o lado de apoio para baixo e registre as medidas físicas. Uma foto sozinha não fornece a forma nem as dimensões reais do alimento.
3. Meça o arquivo e calibre pela maior dimensão cadastrada. O mesmo fator é aplicado nos três eixos para preservar as proporções. Se algum eixo exceder a tolerância de 2%, revise a orientação, as medidas de referência ou o modelo de origem. A calibração elimina o desvio da base em Y e centraliza X e Z.
4. Valide o GLB gravado. O limite de publicação é 15 MB decimais (15.000.000 bytes) e 2048 px por lado de cada textura. A calibração redimensiona texturas maiores preservando a proporção com Sharp. A onda evita Draco, meshopt e KTX2 para priorizar a compatibilidade com Scene Viewer e Quick Look.
5. Publique GLB, capa e USDZ opcional na área do restaurante, com os controles de autorização do produto. Registre as medidas, licença, origem e estado da conferência. Carregue a capa primeiro e o GLB sob demanda. Habilite AR após conferir o arquivo utilizável e os caminhos de AR previstos para o produto.

## Comandos locais

Requer Node.js 24. Use dimensões em centímetros e ponto decimal.

```sh
npm run modelos:medir -- modelos-fonte/demo/abacate-khronos-original.glb
npm run modelos:gerar-prato-teste
npm run modelos:calibrar -- modelos-fonte/demo/abacate-khronos-original.glb --largura 10 --profundidade 6.8 --altura 4.4 --rotacao 0.5,0.5,-0.5,0.5 --textura-max 1024 --jpeg --saida public/modelos/demo/abacate.glb
npm run modelos:validar -- public/modelos/demo/abacate.glb --largura 10 --profundidade 6.8 --altura 4.4
npm run modelos:validar -- public/modelos/demo/prato-teste-28cm.glb --largura 28 --profundidade 28 --altura 2.5
```

O parâmetro opcional `--rotacao` recebe um quaternion unitário na ordem x,y,z,w, aplicado antes de medir. No abacate, ele orienta a face cortada para cima e o comprimento no eixo X. As dimensões de referência de 10 × 6,8 × 4,4 cm são demonstrativas e acompanham as proporções do ativo CC0 de Microsoft/Khronos. As 16 marcas do prato de teste estão espaçadas em 5 cm ao longo do arco que passa pelos centros das marcas. As capas são ilustrações identificadas como demonstrativas. O cadastro, as medições e os créditos estão em `public/modelos/demo/medidas.json`.

`--textura-max` reduz o limite do maior lado da textura sem ampliá-la. `--jpeg` converte mapas de cor opaca, oclusão e metalicidade/rugosidade para JPEG, com qualidade 90 e amostragem 4:4:4. Mapas normais e texturas que usam transparência preservam seu formato.

O GLB calibrado do abacate passou de 8.110.488 para 1.216.244 bytes (redução de 85%). As três texturas passaram de 2048 × 2048 para 1024 × 1024 px. O mapa de cor e o de metalicidade/rugosidade usam JPEG e o mapa normal continua em PNG. As medidas e a posição da base conferidas no arquivo permaneceram iguais.

## USDZ e teste físico

- **Sem `ios-src`.** O Quick Look recebe um USDZ gerado pelo `model-viewer` a partir da geometria e das transformações do GLB quando o usuário ativa AR no iPhone. Esse é o caminho da demonstração, com equivalência de geometria e escala esperada a partir da mesma cena de origem. Confira a exportação, a aparência e a escala no Quick Look.
- **Com `ios-src`.** Receba o USDZ do fornecedor, com a mesma orientação, base e dimensões do GLB. Para conferir o arquivo separadamente, use ferramentas de USD para ler o eixo vertical, a unidade e a caixa envolvente em coordenadas de mundo. Compare em metros antes de publicar e confira novamente no iPhone. Esta onda no Windows automatiza a conferência do GLB e deixa a inspeção do USDZ para o fluxo do fornecedor.
- **Teste físico em HTTPS.** Em Android (WebXR ou Scene Viewer) e iPhone (Quick Look), ative AR com escala fixa (`ar-scale="fixed"`), posicione o prato de teste sobre uma mesa, compare diâmetro e altura com uma referência medida e observe a ancoragem ao mover o celular. Confira também a tentativa de redimensionar e o retorno ao cardápio. Registre o resultado conforme [VALIDACAO.md](VALIDACAO.md). Nesta onda, `validada-arquivo` registra a conferência automatizada do GLB. Câmera, ancoragem, escala real e equivalência do USDZ estão pendentes de teste físico.
