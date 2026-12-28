import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ isNativeApp: true }));
const plugin = vi.hoisted(() => ({ initialize: vi.fn(), login: vi.fn(), logout: vi.fn() }));

vi.mock('./platform', () => platform);
vi.mock('@capgo/capacitor-social-login', () => ({ SocialLogin: plugin }));

/** Módulo novo a cada teste, como depois de reabrir o app. */
const load = async () => {
  vi.resetModules();
  return import('./googleSignIn');
};

describe('tokens do Google no aparelho', () => {
  beforeEach(() => {
    platform.isNativeApp = true;
    plugin.initialize.mockReset().mockResolvedValue(undefined);
    plugin.logout.mockReset().mockResolvedValue(undefined);
    plugin.login.mockReset().mockResolvedValue({ result: { responseType: 'online', idToken: 'id-token' } });
  });

  it('o login devolve o token e apaga a cópia gravada', async () => {
    const { signInWithGoogleNative } = await load();
    await expect(signInWithGoogleNative()).resolves.toMatchObject({ credential: 'id-token' });
    await vi.waitFor(() => expect(plugin.logout).toHaveBeenCalledWith({ provider: 'google' }));
  });

  it('ao sair, inicializa o plugin antes de apagar', async () => {
    const { clearGoogleTokens } = await load();
    await clearGoogleTokens();
    expect(plugin.initialize.mock.invocationCallOrder[0]).toBeLessThan(plugin.logout.mock.invocationCallOrder[0]);
  });

  it('falha ao apagar não impede entrar nem sair', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    plugin.logout.mockRejectedValue(new Error('sem Google Play'));
    const { signInWithGoogleNative, clearGoogleTokens } = await load();
    await expect(clearGoogleTokens()).resolves.toBeUndefined();
    await expect(signInWithGoogleNative()).resolves.toMatchObject({ credential: 'id-token' });
  });

  it('no site não carrega o plugin', async () => {
    platform.isNativeApp = false;
    const { clearGoogleTokens } = await load();
    await clearGoogleTokens();
    expect(plugin.initialize).not.toHaveBeenCalled();
    expect(plugin.logout).not.toHaveBeenCalled();
  });
});
