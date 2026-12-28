import { registerPlugin } from '@capacitor/core';
import { isIosApp } from './platform';

interface SessionStoragePlugin {
  get(): Promise<{ token?: string }>;
  set(options: { token: string }): Promise<void>;
  clear(): Promise<void>;
}

/** ios/App/App/SessionStoragePlugin.swift */
const SessionStorage = registerPlugin<SessionStoragePlugin>('SessionStorage');

/**
 * No iOS a sessão é um token no Keychain, enviado em `Authorization`. O app abre em
 * `capacitor://`, e o WebKit trata os cookies da API como de terceiros. No site e no
 * Android a sessão continua no cookie HttpOnly, e nada aqui tem efeito.
 */
export const usesTokenSession = isIosApp;

export const sessionCredentials: RequestCredentials = usesTokenSession ? 'omit' : 'include';

let cached: string | null | undefined;

export async function getSessionHeaders(): Promise<Record<string, string>> {
  if (!usesTokenSession) return {};
  if (cached === undefined) cached = (await SessionStorage.get()).token ?? null;
  return cached ? { Authorization: `Bearer ${cached}` } : {};
}

export async function saveSession(token: string | undefined): Promise<void> {
  if (!usesTokenSession) return;
  if (!token) throw new Error('Não foi possível abrir a sessão no app. Tente novamente mais tarde.');
  await SessionStorage.set({ token });
  cached = token;
}

export async function clearSession(): Promise<void> {
  if (!usesTokenSession) return;
  cached = null;
  await SessionStorage.clear();
}
