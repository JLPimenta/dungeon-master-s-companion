# App iOS

O app é o mesmo frontend do site e do [app Android](mobile-android.md), empacotado com Capacitor. Ele usa a mesma API e a mesma conta.

## Como a sessão funciona

O iOS não deixa o app abrir em `https://`. A origem é `capacitor://www.grimoriodepersonagens.com.br`, e o WebKit trata os cookies da API como de terceiros. Por isso, só no iOS:

- A API libera essa origem no CORS. Ela é calculada a partir de `FRONTEND_URL`, sem variável nova.
- Ao entrar, a API devolve o token no corpo da resposta, sem cookies. O site e o Android continuam recebendo só cookies.
- O app guarda o token no Keychain (`SessionStoragePlugin.swift`) e o envia em `Authorization` (`src/native/session.ts`).

**Se `FRONTEND_URL` mudar na API, mude `hostname` em `capacitor.config.ts` junto.** A API com esse suporte precisa estar no ar antes do teste do app; sem ela, nenhuma chamada funciona.

## Gerar o app

O workflow `.github/workflows/ios-app.yml` roda a cada push em `feature/app-ios` e, depois que estiver em `master`, também em **Actions > App iOS > Run workflow**. Ele usa as mesmas variáveis do Android: `VITE_RECAPTCHA_SITE_KEY` e `VITE_GOOGLE_CLIENT_ID`. Os **Artifacts** da execução são:

| Arquivo | Conteúdo |
|---|---|
| `simulador-…` | Capturas do app aberto no simulador e o log do console |
| `grimorio-ios-…` | O `.ipa` **sem assinatura**, para instalar no iPhone |

## Instalar no iPhone sem conta paga

O `.ipa` precisa ser assinado com uma conta Apple gratuita, por um programa como [Sideloadly](https://sideloadly.io) ou [AltStore](https://altstore.io), no Windows ou no Mac. O app vence em 7 dias e precisa ser renovado. Use uma conta Apple secundária.

Para atualizar sem perder a sessão, instale por cima, com a mesma conta Apple.

## Login com Google

Usa o Google Sign-In nativo, com o cliente OAuth do tipo **iOS** do mesmo projeto do cliente web. O token sai emitido para o cliente **Web**, como no Android.

O ID do cliente iOS fica em dois lugares, que precisam combinar: `.env.ios` e, invertido, `CFBundleURLSchemes` no `Info.plist`.

## Identificador

O projeto usa `br.com.grimoriodepersonagens.playtest`. O identificador `br.com.grimoriodepersonagens.app` fica reservado para a App Store, porque uma conta gratuita poderia prendê-lo. Na versão da loja, troque:

1. `PRODUCT_BUNDLE_IDENTIFIER` em `project.pbxproj` e `BUNDLE_ID` no workflow.
2. O cliente OAuth iOS, em `.env.ios` e no `Info.plist`.

A loja também pede a conta paga do Apple Developer Program e uma opção de login equivalente ao Google, como "Entrar com a Apple".

## Comportamento próprio do app

- **Área segura e teclado:** o WebView fica fora do notch e da barra inferior e encolhe com o teclado (`RootViewController.swift`). As telas não precisam de CSS próprio.
- **Voltar:** deslizar da borda esquerda volta de tela.
- **Keychain:** o token não vai para backup. Depois de reinstalar o app, é preciso entrar de novo.

`src/native/iosProject.test.ts` falha se as configurações se perderem, por exemplo ao recriar a pasta `ios/`. Ícones e abertura são gerados com `npx capacitor-assets generate --ios`.

## Compilar no computador

Só no Mac, com Xcode 26 e Node 22. Crie `.env.ios.local` com as duas variáveis públicas e rode `npm ci`, `npm run ios:sync` e `npx cap open ios`.

## Conferir em um iPhone

1. O reCAPTCHA aparece e libera o login.
2. Entrar com email e senha, fechar o app e abrir de novo mantém a sessão.
3. Entrar com Google, inclusive em uma conta nova, passando pelos termos de uso.
4. Criar e editar uma ficha, com armas, itens e magias, e ver a alteração no site.
5. O teclado não cobre o campo em edição, e a tela não se aproxima ao tocar em um campo.
6. O link de compartilhamento é copiado e abre no navegador de outro aparelho.
7. Sair da conta, fechar o app e abrir de novo continua fora da conta.
8. Mandar o app para segundo plano com o salvamento automático ligado mantém a última alteração.
