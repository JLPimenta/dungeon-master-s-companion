import { cn } from '@/lib/utils';
import { PASSWORD_PATTERN, PASSWORD_SPECIAL_CHARS } from '@/utils/accountValidation';

interface Rule {
  label: string;
  test: (p: string) => boolean;
  wide?: boolean;
}

const rules: Rule[] = [
  { label: 'Mínimo 8 caracteres',  test: p => p.length >= 8 },
  { label: 'Letra maiúscula',       test: p => /[A-Z]/.test(p) },
  { label: 'Letra minúscula',       test: p => /[a-z]/.test(p) },
  { label: 'Número',                test: p => /\d/.test(p) },
  { label: `Caractere especial: ${PASSWORD_SPECIAL_CHARS}`, test: p => /[@$!%*?&]/.test(p), wide: true },
];

const hasUnsupportedCharacter = (password: string) => /[^A-Za-z\d@$!%*?&]/.test(password);

// eslint-disable-next-line react-refresh/only-export-components
export function getPasswordStrength(password: string): number {
  return rules.filter(r => r.test(password)).length;
}

/** Igual à validação da API: atender às regras não basta se houver outro símbolo, espaço ou acento. */
// eslint-disable-next-line react-refresh/only-export-components
export function isPasswordStrong(password: string): boolean {
  return PASSWORD_PATTERN.test(password);
}

const weak = { label: 'Muito fraca', color: 'bg-danger-text' };
const fair = { label: 'Fraca',       color: 'bg-orange-500' };
const medium = { label: 'Média',     color: 'bg-yellow-500' };
const strong = { label: 'Forte',     color: 'bg-success' };

/** "Forte" só aparece quando a API aceitaria a senha. */
function levelOf(password: string, strength: number) {
  if (isPasswordStrong(password)) return strong;
  return [weak, fair, medium, medium, medium, medium][strength];
}

interface Props {
  password: string;
}

export function PasswordStrengthIndicator({ password }: Props) {
  if (!password) return null;

  const strength = getPasswordStrength(password);
  const { label, color } = levelOf(password, strength);

  return (
    <div className="mt-1.5 flex flex-col gap-1.5">
      <div className="flex gap-1" aria-hidden="true">
        {rules.map((rule, i) => (
          <div
            key={rule.label}
            className={cn('h-[5px] flex-1 rounded-full transition-colors duration-300', i < strength ? color : 'bg-border')}
          />
        ))}
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Força: <strong className="font-semibold text-foreground">{label}</strong>
      </p>

      <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5">
        {rules.map(rule => {
          const ok = rule.test(password);
          return (
            <li key={rule.label} className={cn('text-sm', rule.wide && 'col-span-2', ok ? 'text-foreground' : 'text-muted-foreground')}>
              <span aria-hidden="true" className={ok ? 'text-success' : undefined}>{ok ? '✓ ' : '× '}</span>
              <span className="sr-only">{ok ? 'Atendido: ' : 'Pendente: '}</span>
              {rule.label}
            </li>
          );
        })}
        {hasUnsupportedCharacter(password) && (
          <li className="col-span-2 text-sm text-danger-text" role="alert">
            <span aria-hidden="true">× </span>
            Use só letras sem acento, números e os caracteres especiais acima, sem espaços.
          </li>
        )}
      </ul>
    </div>
  );
}
