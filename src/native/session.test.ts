import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ isIosApp: true }));
const plugin = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), clear: vi.fn() }));
vi.mock('./platform', () => platform);
vi.mock('@capacitor/core', () => ({ registerPlugin: () => plugin }));

const user = { id: 'u1' };
const fetchMock = vi.fn();
const respond = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(new Response(status === 204 ? null : JSON.stringify(body), { status }));
const lastRequest = () => fetchMock.mock.calls.at(-1)![1] as RequestInit & { headers: Record<string, string> };

/** Módulos novos a cada teste, como depois de reabrir o app. */
const load = async (isIosApp: boolean) => {
  platform.isIosApp = isIosApp;
  vi.resetModules();
  const [{ apiAuthService }, { apiService }] = await Promise.all([
    import('@/services/apiAuthService'),
    import('@/services/apiService'),
  ]);
  return { apiAuthService, apiService };
};

describe('sessão', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    plugin.get.mockReset().mockResolvedValue({});
    plugin.set.mockReset().mockResolvedValue(undefined);
    plugin.clear.mockReset().mockResolvedValue(undefined);
  });

  it('iOS: guarda o token ao entrar e o envia nas chamadas de conta e de fichas', async () => {
    const { apiAuthService, apiService } = await load(true);
    respond({ user, token: 'jwt' });
    await apiAuthService.login({ email: 'a@b.c', password: 'x' });
    expect(plugin.set).toHaveBeenCalledWith({ token: 'jwt' });

    respond([]);
    await apiService.getAll();
    expect(lastRequest()).toMatchObject({ credentials: 'omit', headers: { Authorization: 'Bearer jwt' } });
  });

  it('iOS: ao reabrir, lê o token do Keychain uma vez', async () => {
    plugin.get.mockResolvedValue({ token: 'guardado' });
    const { apiAuthService } = await load(true);
    respond(user);
    respond(user);
    await apiAuthService.getCurrentUser();
    await expect(apiAuthService.getCurrentUser()).resolves.toEqual(user);
    expect(lastRequest().headers.Authorization).toBe('Bearer guardado');
    expect(plugin.get).toHaveBeenCalledTimes(1);
  });

  it('iOS: sair apaga o token mesmo sem internet', async () => {
    plugin.get.mockResolvedValue({ token: 'guardado' });
    fetchMock.mockRejectedValue(new TypeError('offline'));
    const { apiAuthService } = await load(true);
    await apiAuthService.logout();
    expect(plugin.clear).toHaveBeenCalled();

    respond(user);
    fetchMock.mockReset();
    respond(user);
    await apiAuthService.getCurrentUser();
    expect(lastRequest().headers.Authorization).toBeUndefined();
  });

  it('iOS: não finge que entrou se a API não devolver o token', async () => {
    const { apiAuthService } = await load(true);
    respond({ user });
    await expect(apiAuthService.login({ email: 'a@b.c', password: 'x' })).rejects.toThrow('sessão');
  });

  it('iOS: excluir a conta apaga o token', async () => {
    const { apiAuthService } = await load(true);
    respond(null, 204);
    await apiAuthService.deleteAccount();
    expect(plugin.clear).toHaveBeenCalled();
  });

  it('site e Android: continuam só com cookies', async () => {
    const { apiAuthService } = await load(false);
    respond({ user });
    await apiAuthService.login({ email: 'a@b.c', password: 'x' });
    respond(null, 204);
    await apiAuthService.logout();
    expect(lastRequest()).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(lastRequest().headers.Authorization).toBeUndefined();
    for (const method of Object.values(plugin)) expect(method).not.toHaveBeenCalled();
  });
});
