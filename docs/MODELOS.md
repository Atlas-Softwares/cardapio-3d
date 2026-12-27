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

## Limite de entrada do envio (medição de 27/12)

Hoje o envio do painel recusa GLB acima de 15 MB **antes** de otimizar. Esta medição diz se dá para receber até cerca de 40 MB e otimizar no servidor. O limite não mudou: o script chama `otimizarGlb` com um limite de entrada só da medição.

**Como foi medido.**
- `scripts/modelos/medir-ram.mjs` gera um GLB parecido com um escaneamento e mede o caminho do servidor: ler o arquivo, `otimizarGlb` e `validarUploadGlb`, como no salvar da ficha.
- O GLB tem 4 texturas de 4096 px (cor, normal, oclusão e rugosidade). A malha preenche o resto do tamanho, com o prato fora do centro e flutuando.
  - Perfil `suave`: textura perto da de uma foto de comida, cerca de 3,3 MB cada.
  - Perfil `ruido`: pior caso de textura, cerca de 11 MB cada.
- Cada medição roda num processo novo. O pico é o maior RSS do processo (`maxRSS`, mais a amostragem a cada 5 ms).
- Máquina: o PC do Isaac (Windows, 16 threads, Node 24). A CPU da Vercel pode ser mais lenta, então o tempo serve só de ordem de grandeza.

```sh
node --import ./scripts/db/servidor.mjs scripts/modelos/medir-ram.mjs gerar 40 /tmp/scan-40.glb [suave|ruido]
node --expose-gc --import ./scripts/db/servidor.mjs scripts/modelos/medir-ram.mjs medir /tmp/scan-40.glb
```

| Entrada | Perfil | Vértices | Pico de RAM | Acima da base | Tempo | Saída | Resultado |
|---|---|---|---|---|---|---|---|
| 15 MB | suave | 32 mil | 583 MB | 505 MB | 1,2 s | 2,9 MB | publicado, escala conferida |
| 25 MB | suave | 211 mil | 605 MB | 526 MB | 1,9 s | 12,9 MB | publicado, escala conferida |
| 40 MB | suave | 479 mil | 700 MB | 622 MB | 2,4 s | 27,9 MB | **recusado** depois de otimizar: "GLB excede 15 MB." |
| 46 MB | ruido | 256 | 646 MB | 567 MB | 1,7 s | 5,7 MB | publicado, escala conferida |

**O que os números dizem.**
1. **A RAM não é o problema.** O pico fica abaixo de 0,7 GB até 46 MB, cerca de um terço dos 2 GB de uma função da Vercel.
   - Quase todo o pico vem de decodificar e reduzir as 4 texturas de 4096 px (sharp). Um arquivo de 15 MB, que já é aceito hoje, chega a 0,58 GB.
   - A malha pesa pouco: de 15 para 40 MB, o pico sobe só 0,12 GB.
2. **O limite de saída é o problema.** A otimização reduz as texturas para 2048 px, mas não simplifica a malha.
   - Um escaneamento pesado em textura cai muito: 46 MB viram 5,7 MB.
   - Um pesado em malha continua grande: 40 MB viram 27,9 MB e são recusados.
3. **Envios simultâneos somam.** Com o Fluid compute, uma instância pode atender vários pedidos ao mesmo tempo. Três envios de 40 MB juntos chegam perto de 2 GB. O limite por admin (`fix/limite-envio-admin`) conta arquivos e bytes, não envios ao mesmo tempo.

**Recomendação (o Isaac decide).**
- Subir a entrada para 40 MB (40.000.000 bytes) e manter a saída em 15 MB. Isso aceita os escaneamentos pesados em textura, que são os mais comuns com 4096 px.
- Quando a saída passar de 15 MB, trocar "GLB excede 15 MB." por uma mensagem que diga o que fazer: a malha está detalhada demais, então exporte de novo no app com menos detalhe.
- Onde mudar:
  - `LIMITE_BYTES` em `admin-modelo-3d/services/leitor-modelo.ts`;
  - `LIMITES_ENVIO.glb` em `admin/models/envio.ts`;
  - o limite de entrada de `otimizarGlb` no salvar da ficha (`lerGlbOtimizado`, em `server/repositorios/painel.ts`);
  - as conferências de tamanho do `painel.ts` (`LIMITE_GLB_BYTES`).
- Para depois: simplificar a malha no servidor (`simplify` do `@gltf-transform/functions`, que só roda no servidor e não esbarra na CSP). Isso pede o pacote `meshoptimizer`, que não está instalado (decisão do Isaac). O arquivo publicado continuaria sem compressão.

## USDZ e teste físico

- **Sem `ios-src`.** O Quick Look recebe um USDZ gerado pelo `model-viewer` a partir da geometria e das transformações do GLB quando o usuário ativa AR no iPhone. Esse é o caminho da demonstração, com equivalência de geometria e escala esperada a partir da mesma cena de origem. Confira a exportação, a aparência e a escala no Quick Look.
- **Com `ios-src`.** Receba o USDZ do fornecedor, com a mesma orientação, base e dimensões do GLB. Para conferir o arquivo separadamente, use ferramentas de USD para ler o eixo vertical, a unidade e a caixa envolvente em coordenadas de mundo. Compare em metros antes de publicar e confira novamente no iPhone. Esta onda no Windows automatiza a conferência do GLB e deixa a inspeção do USDZ para o fluxo do fornecedor.
- **Teste físico em HTTPS.** Em Android (WebXR ou Scene Viewer) e iPhone (Quick Look), ative AR com escala fixa (`ar-scale="fixed"`), posicione o prato de teste sobre uma mesa, compare diâmetro e altura com uma referência medida e observe a ancoragem ao mover o celular. Confira também a tentativa de redimensionar e o retorno ao cardápio. Registre o resultado conforme [VALIDACAO.md](VALIDACAO.md). Nesta onda, `validada-arquivo` registra a conferência automatizada do GLB. Câmera, ancoragem, escala real e equivalência do USDZ estão pendentes de teste físico.
