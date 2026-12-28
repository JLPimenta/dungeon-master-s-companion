import { afterEach, describe, expect, it, vi } from 'vitest';
import { randomUUID } from './setup';
import { copyText } from '@/utils/copyText';

afterEach(() => vi.unstubAllGlobals());

describe('recursos que o iOS pode não oferecer fora de https', () => {
  it('gera UUID v4 sem repetir', () => {
    const ids = Array.from({ length: 200 }, randomUUID);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('copia sem navigator.clipboard e não deixa nada na tela', async () => {
    vi.stubGlobal('navigator', {});
    let copied = '';
    document.execCommand = vi.fn(() => {
      copied = (document.querySelector('textarea') as HTMLTextAreaElement).value;
      return true;
    });
    await copyText('https://exemplo.com/ficha');
    expect(copied).toBe('https://exemplo.com/ficha');
    expect(document.querySelector('textarea')).toBeNull();

    document.execCommand = vi.fn(() => false);
    await expect(copyText('x')).rejects.toThrow();
  });
});
