import { generateNonce, consumeNonce } from '@/utils/generateNonce';
import { isNativeApp } from './platform';

let initialized = false;

async function getSocialLogin() {
  // Importação tardia para o plugin não entrar no bundle do site.
  const { SocialLogin } = await import('@capgo/capacitor-social-login');

  if (!initialized) {
    await SocialLogin.initialize({
      google: {
        webClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        iOSClientId: import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID,
        // Faz o token do iOS sair com o cliente web em `aud`.
        iOSServerClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        mode: 'online',
      },
    });
    initialized = true;
  }
  return SocialLogin;
}

/**
 * Login com Google pelo Credential Manager no Android e pelo Google Sign-In no iOS. O fluxo web do botão oficial é
 * bloqueado pelo Google em WebView. O ID token tem como `aud` o mesmo cliente web
 * (VITE_GOOGLE_CLIENT_ID), então a API valida igual ao login do site.
 */
export async function signInWithGoogleNative(): Promise<{ credential: string; nonce: string | null }> {
  const SocialLogin = await getSocialLogin();

  const { result } = await SocialLogin.login({
    provider: 'google',
    options: { nonce: generateNonce() },
  });
  const nonce = consumeNonce();
  // Daqui em diante só a API usa o token; a cópia gravada pelo plugin pode sumir já.
  void clearGoogleTokens();

  if (result.responseType !== 'online' || !result.idToken) {
    throw new Error('O Google não retornou um token de identidade.');
  }
  return { credential: result.idToken, nonce };
}

/**
 * Apaga os tokens do Google que o plugin grava sem criptografia no aparelho. Nunca
 * falha: um erro aqui não pode impedir a pessoa de entrar ou de sair da conta.
 */
export async function clearGoogleTokens(): Promise<void> {
  if (!isNativeApp) return;
  try {
    const SocialLogin = await getSocialLogin();
    await SocialLogin.logout({ provider: 'google' });
  } catch (err) {
    console.warn('Não foi possível apagar os tokens do Google.', err);
  }
}

/** O usuário fechou o seletor de contas: não é erro para mostrar. */
export function isGoogleSignInCancelled(err: unknown): boolean {
  const { code, message } = (err ?? {}) as { code?: string; message?: string };
  return code === 'USER_CANCELLED' || /cancel/i.test(message ?? '');
}
