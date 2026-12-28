import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOADER_DELAY_MS } from '@/components/brand/FullscreenLoader';
import { CaptchaFrame } from './CaptchaFrame';
import { GoogleSignInButton } from './GoogleSignInButton';
import Login from '@/pages/Login';
import Register from '@/pages/Register';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const auth = { login: vi.fn(), register: vi.fn(), loginWithGoogle: vi.fn() };
const toast = vi.fn();
const navigate = vi.fn();
const googleProps = vi.fn();

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('react-router-dom', async importOriginal => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => navigate,
}));
vi.mock('react-google-recaptcha', () => ({
  default: ({ onChange }: { onChange: (token: string) => void }) => (
    <button type="button" onClick={() => onChange('token')}>captcha</button>
  ),
}));
vi.mock('@react-oauth/google', () => ({
  GoogleLogin: (props: { width?: number; onSuccess: (r: { credential: string }) => void }) => {
    googleProps(props);
    return <button type="button" onClick={() => props.onSuccess({ credential: 'cred' })}>google</button>;
  },
}));

function deferred() {
  let resolve!: () => void;
  let reject!: (err: Error) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const passLoaderDelay = () => act(() => { vi.advanceTimersByTime(LOADER_DELAY_MS); });

function mockWidth(width: number) {
  return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width } as DOMRect);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('validação de email nas telas', () => {
  it('login: email sem domínio completo avisa e não chama a API', () => {
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'teste@123' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'segredo' } });
    fireEvent.click(screen.getByText('captcha'));
    fireEvent.submit(screen.getByLabelText('Email').closest('form')!);
    expect(screen.getByText('Informe um email válido.')).toBeInTheDocument();
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('cadastro: avisa ao sair do campo e respeita o limite de caracteres', () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    const email = screen.getByLabelText('Email');
    expect(email).toHaveAttribute('maxlength', '254');
    expect(screen.getByLabelText('Nome')).toHaveAttribute('maxlength', '255');
    fireEvent.change(email, { target: { value: 'teste@123' } });
    expect(screen.queryByText('Informe um email válido.')).not.toBeInTheDocument();
    fireEvent.blur(email);
    expect(screen.getByText('Informe um email válido.')).toBeInTheDocument();
    fireEvent.change(email, { target: { value: 'teste@exemplo.com' } });
    expect(screen.queryByText('Informe um email válido.')).not.toBeInTheDocument();
  });

  it('cadastro: a senha do erro relatado não é mais "Forte"', () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Abc12345' } });
    expect(screen.getByText('Média')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Abc1234!' } });
    expect(screen.getByText('Forte')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'Abc1234#!' } });
    expect(screen.getByText('Média')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Use só letras sem acento');
  });
});

describe('tela de carregamento do login', () => {
  function submitPassword() {
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'segredo' } });
    fireEvent.click(screen.getByText('captcha'));
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  }

  it('login por senha: mostra o livro depois do atraso e segue para o início', async () => {
    const call = deferred();
    auth.login.mockReturnValue(call.promise);
    submitPassword();

    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
    passLoaderDelay();
    expect(document.querySelector('[aria-busy="true"] svg')).not.toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Entrando…');

    await act(async () => { call.resolve(); await call.promise; });
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('login por senha com erro: some o carregamento e o formulário continua preenchido', async () => {
    const call = deferred();
    auth.login.mockReturnValue(call.promise);
    submitPassword();
    passLoaderDelay();

    await act(async () => { call.reject(new Error('Senha inválida')); await call.promise.catch(() => {}); });
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
    expect(screen.getByLabelText('Email')).toHaveValue('a@b.com');
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'Senha inválida' }));
    expect(navigate).not.toHaveBeenCalled();
  });

  it('Google: também mostra o carregamento', async () => {
    const call = deferred();
    auth.loginWithGoogle.mockReturnValue(call.promise);
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.click(screen.getByText('google'));
    passLoaderDelay();
    expect(screen.getByRole('status')).toHaveTextContent('Entrando…');

    await act(async () => { call.resolve(); await call.promise; });
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('Google, primeiro acesso: troca o carregamento pelo diálogo dos termos', async () => {
    const call = deferred();
    auth.loginWithGoogle.mockReturnValue(call.promise);
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.click(screen.getByText('google'));
    passLoaderDelay();

    await act(async () => { call.reject(new Error('Aceite os termos de uso')); await call.promise.catch(() => {}); });
    expect(document.querySelector('.fixed.z-\\[60\\]')).toBeNull();
    expect(screen.getByText('Complete seu cadastro')).toBeInTheDocument();
  });

  it('cadastro com Google: também mostra o carregamento', async () => {
    const call = deferred();
    auth.loginWithGoogle.mockReturnValue(call.promise);
    render(<MemoryRouter><Register /></MemoryRouter>);
    fireEvent.click(screen.getByText('google'));
    passLoaderDelay();
    expect(screen.getByRole('status')).toHaveTextContent('Criando sua conta…');

    await act(async () => { call.resolve(); await call.promise; });
    expect(navigate).toHaveBeenCalledWith('/');
  });
});

describe('widgets do Google em telas estreitas', () => {
  const scaleOf = () =>
    (screen.getByTestId('captcha-frame').firstElementChild as HTMLElement).style.transform;

  it('reCAPTCHA reduz até a largura dos campos e ajusta a altura do bloco', () => {
    mockWidth(284);
    render(<CaptchaFrame><span /></CaptchaFrame>);
    expect(scaleOf()).toBe(`scale(${284 / 304})`);
    expect(screen.getByTestId('captcha-frame').style.height).toBe(`${78 * (284 / 304)}px`);
  });

  it('reCAPTCHA não amplia quando há espaço sobrando', () => {
    mockWidth(396);
    render(<CaptchaFrame><span /></CaptchaFrame>);
    expect(scaleOf()).toBe('');
    expect(screen.getByTestId('captcha-frame').style.height).toBe('78px');
  });

  it.each([[297, 297], [640, 400], [150, 200]])(
    'botão do Google em %ipx de espaço recebe largura %i',
    (available, expected) => {
      mockWidth(available);
      render(<GoogleSignInButton onSuccess={() => {}} />);
      expect(googleProps).toHaveBeenLastCalledWith(expect.objectContaining({ width: expected }));
    },
  );
});
