import { isIosApp } from './platform';

/** Ajustes do WebView do iOS que precisam valer antes da primeira tela. */
export function setupNativePlatform(): void {
  if (!isIosApp) return;

  // Sem isto, o iOS aproxima a tela ao tocar em campos com letra menor que 16px.
  document
    .querySelector('meta[name="viewport"]')
    ?.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0');

  // `randomUUID` só existe em contexto seguro e a partir do iOS 15.4. As fichas o
  // usam para criar armas, itens e magias.
  if (typeof crypto.randomUUID !== 'function') {
    Object.defineProperty(crypto, 'randomUUID', { value: randomUUID, configurable: true });
  }
}

/** UUID v4 (RFC 4122) sobre `getRandomValues`, disponível em qualquer contexto. */
export function randomUUID(): `${string}-${string}-${string}-${string}-${string}` {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
