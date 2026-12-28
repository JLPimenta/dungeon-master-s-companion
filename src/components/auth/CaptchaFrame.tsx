import type { ReactNode } from 'react';
import { useElementWidth } from '@/hooks/useElementWidth';

/** Tamanho fixo do reCAPTCHA "normal"; o Google não oferece largura fluida. */
const CAPTCHA_WIDTH = 304;
const CAPTCHA_HEIGHT = 78;

/**
 * Faz o reCAPTCHA caber no cartão em telas estreitas: reduz o widget até a largura
 * dos campos, sem nunca ampliar. Em telas largas ele fica centralizado, no tamanho original.
 */
export function CaptchaFrame({ children }: { children: ReactNode }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const scale = width ? Math.min(1, width / CAPTCHA_WIDTH) : 1;

  return (
    <div
      ref={ref}
      data-testid="captcha-frame"
      className="flex w-full justify-center"
      style={{ height: CAPTCHA_HEIGHT * scale }}
    >
      <div
        className="shrink-0 origin-top"
        style={{
          width: CAPTCHA_WIDTH,
          height: CAPTCHA_HEIGHT,
          transform: scale < 1 ? `scale(${scale})` : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}
