import type { CapacitorConfig } from '@capacitor/cli';

/**
 * O WebView serve os arquivos locais sob o mesmo domínio do site em produção.
 *
 * Android: a origem é idêntica à do site (https), então sessão, CSRF, reCAPTCHA e
 * links de compartilhamento funcionam como na web.
 *
 * iOS: o sistema não permite https aqui, e a origem é `capacitor://<hostname>`. A API
 * libera essa origem a partir de FRONTEND_URL e entrega a sessão como token, guardado
 * no Keychain (src/native/session.ts).
 *
 * Se FRONTEND_URL mudar na API, este valor precisa mudar junto.
 */
const hostname = process.env.CAP_SERVER_HOSTNAME ?? 'www.grimoriodepersonagens.com.br';

const config: CapacitorConfig = {
  // No iOS vale o identificador do projeto do Xcode (docs/mobile-ios.md).
  appId: 'br.com.grimoriodepersonagens.app',
  appName: 'Grimório',
  webDir: 'dist',
  backgroundColor: '#12151B',
  server: {
    androidScheme: 'https',
    hostname,
  },
  android: {
    allowMixedContent: false,
    // A CSP do index.html não libera script inline, então a ponte nativa depende
    // de DOCUMENT_START_SCRIPT, disponível em WebViews modernos.
    minWebViewVersion: 90,
  },
  plugins: {
    // Sem viewport-fit=cover, o WebView fica dentro da área segura e acompanha o
    // teclado, sem exigir mudanças de CSS nas telas do redesign.
    SystemBars: {
      insetsHandling: 'native',
      style: 'DARK',
    },
    SocialLogin: {
      // Só o Google é usado; os demais SDKs ficam de fora dos apps.
      providers: {
        google: true,
        facebook: false,
        apple: false,
        twitter: false,
      },
    },
  },
};

export default config;
