# Segurança — o que o back-end precisa garantir

> Branch `docs/seguranca`: **nunca é mergeada na `develop`**. Serve de entrada para quem fizer o back-end (API, armazenamento e autenticação).
> O front-end hoje é todo mocado. Tudo que o navegador valida pode ser burlado, então o servidor precisa repetir cada validação.
> Quando o front resolver um item, ele é marcado como ✅ com a branch/commit.

Severidade: 🔴 alta · 🟠 média · 🟡 baixa.

## 1. 🔴 Isolamento entre restaurantes (multi-tenant)

- **Onde:** todas as rotas do painel e da API (categorias, produtos, identidade, arquivos 3D).
- **Risco:** o admin do restaurante A lê ou altera dados do B trocando o slug/ID na requisição (IDOR).
- **Back-end deve:**
  - Tirar o restaurante da **sessão**, nunca do corpo ou da URL.
  - Checar a permissão em toda leitura e escrita.
  - Filtrar todas as queries pelo restaurante da sessão.
- **Como testar:** logado como admin do `demo`, chame a API de produto do `bistro-aurora`. Deve dar 403/404.
- **Front:** o mock já recusa outro restaurante (`podeGerenciar`), mas isso é só UX.

## 2. 🔴 Upload de modelos 3D (GLB e USDZ)

- **Onde:** envio de arquivos no painel (ESCOPO item 5).
- **Riscos:**
  - arquivo falso com extensão `.glb`;
  - arquivo gigante;
  - USDZ (ZIP) com "zip bomb" ou caminhos `../`;
  - GLB apontando para URIs externas.
- **Back-end deve:**
  - Conferir a assinatura real: `glTF` versão 2 para GLB, ZIP para USDZ.
  - Limitar o tamanho: 15 MB para GLB (o mesmo do front) e um limite para USDZ e para o total descompactado.
  - Reprocessar e medir o GLB no servidor (`@gltf-transform`, igual aos scripts `modelos:*`).
  - Recusar recursos externos (só buffers embutidos).
  - Gerar o nome do arquivo no servidor.
  - Nunca servir o arquivo com o nome que o usuário enviou.
- **Como testar:**
  - Renomeie um `.exe` para `.glb` e envie.
  - Envie um GLB de 50 MB.
  - Envie um USDZ com `../../x` dentro.

## 3. 🔴 Armazenamento separado por restaurante

- **Back-end deve:**
  - Guardar em um prefixo por restaurante (`<restauranteId>/<produtoId>/<hash>.glb`), definido pelo servidor.
  - Permitir escrita só para os admins daquele restaurante.
  - Deixar a leitura pública só de arquivos **publicados**.
  - Ao trocar um modelo, invalidar ou versionar o arquivo antigo (nome com hash) para o cache não servir o antigo.

## 4. 🟠 AR só com modelo utilizável

- **Back-end deve:**
  - Recusar `arHabilitado = true` sem GLB válido ou com `validacaoEscala = "reprovada"` (ESCOPO item 5: "não habilitar AR publicamente para um produto sem modelo utilizável").
  - Gravar `validacaoEscala` a partir da medição do servidor.
  - Aceitar "validada-aparelho" só por ação explícita de um admin, registrando quem e quando.

## 5. 🔴 Autenticação do painel

- **Back-end deve:**
  - Senhas com hash forte (argon2/bcrypt).
  - Limite de tentativas no login.
  - Sessão em cookie `HttpOnly`, `Secure` e `SameSite=Lax`, com expiração.
  - Proteção CSRF nas mutações.
  - Logout que invalida a sessão no servidor.
- **Front:** o login de hoje é mock, com usuários fixos no código. **Remova-o** ao integrar.

## 6. 🟠 Link de avaliação do Google (QR Code)

- **Risco:** um admin, ou alguém com a conta dele, troca o link por uma página de phishing, e o QR leva os clientes até ela.
- **Back-end deve:**
  - Aceitar só `https:`.
  - De preferência, aceitar só domínios do Google (`g.page`, `search.google.com`, `www.google.com/maps`, `maps.app.goo.gl`).
  - Registrar quem alterou.
- **Front:** já recusa o que não for `https:`.

## 7. 🟠 Logo e fotos enviados (SVG)

- **Risco:** um SVG pode conter script (XSS).
- **Back-end deve:**
  - Aceitar PNG, JPEG e WebP, ou SVG sanitizado.
  - Servir com o `Content-Type` correto e `Content-Disposition` adequado.
  - Nunca inserir o SVG do usuário inline na página.

## 8. 🟡 Entrega dos arquivos 3D

- **Back-end deve:**
  - Servir GLB como `model/gltf-binary` e USDZ como `model/vnd.usdz+zip`.
  - Usar HTTPS sempre: AR e câmera exigem.
  - Configurar CORS se os arquivos ficarem em outro domínio ou CDN, porque o model-viewer baixa por `fetch`.
  - Usar `Cache-Control` longo com nome versionado.

## 9. 🟡 Dados públicos do cardápio

- **Back-end deve:**
  - Expor só restaurantes, categorias e produtos publicados.
  - Calcular preço e disponibilidade no servidor.
  - Não colocar dados pessoais no cardápio público (LGPD).

## Itens do front (para a onda de segurança)

- [ ] **CSP:** falta. Precisa liberar `blob:`, os workers e os decodificadores do model-viewer, e ser testada com AR no aparelho.
- [x] Permissions-Policy limitando câmera e WebXR ao próprio site, `nosniff`, `X-Frame-Options: DENY`, `poweredByHeader: false` (estrutura inicial `1f3e347`).
- [x] QR de avaliação com `rel="noopener noreferrer"` e link validado como `https:` (`feat/cardapio-base`).
