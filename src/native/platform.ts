import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

/** Verdadeiro só dentro dos apps; no navegador, todo o código nativo fica inativo. */
export const isNativeApp = Capacitor.isNativePlatform();

export const isIosApp = Capacitor.getPlatform() === 'ios';

/** Endereço do site para links. No iOS a origem do app é `capacitor://`, no mesmo domínio. */
export const siteOrigin = (): string =>
  isIosApp ? `https://${window.location.host}` : window.location.origin;

/**
 * Avisa quando o app vai para segundo plano. Ali o sistema pode encerrar o processo
 * a qualquer momento, sem `beforeunload`. Retorna a função de limpeza do efeito.
 */
export function onAppBackground(callback: () => void): () => void {
  if (!isNativeApp) return () => {};
  const handle = App.addListener('pause', callback);
  return () => {
    void handle.then(h => h.remove());
  };
}
