/**
 * Validações de conta, espelhando a API (grimorio-api: shared/constants/validation.constants.ts).
 * Aqui a validação serve para avisar antes de enviar; a API continua sendo quem decide.
 */

/** Limites de caracteres da API. O do email vem do `@IsEmail()`; a senha não tem limite máximo lá. */
export const ACCOUNT_LIMITS = {
  name: 255,
  email: 254,
  characterName: 255,
} as const;

/** Mesma expressão dos DTOs de cadastro, redefinição e troca de senha. Mude os dois juntos. */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

/** Únicos caracteres especiais que a API aceita, já prontos para mostrar na tela. */
export const PASSWORD_SPECIAL_CHARS = '@ $ ! % * ? &';

export const EMAIL_ERROR = 'Informe um email válido.';

const LOCAL_PART = /^[a-z\d!#$%&'*+\-/=?^_`{|}~¡-퟿豈-﷏ﷰ-￯]+$/i;
const DOMAIN_LABEL = /^[a-z\d¡-￿-]+$/i;
const TOP_LEVEL_DOMAIN = /^([a-z¡-¨ª-퟿豈-﷏ﷰ-￯]{2,}|xn[a-z\d-]{2,})$/i;
const FULL_WIDTH = /[！-～]/;

/**
 * Segue as regras do `@IsEmail()` da API: exige domínio com extensão, então "teste@123" é inválido.
 * A única diferença é não aceitar endereços entre aspas ("a b"@exemplo.com), que a API aceitaria.
 */
export function isValidEmail(value: string): boolean {
  if (!value || value.length > ACCOUNT_LIMITS.email) return false;

  const at = value.lastIndexOf('@');
  if (at < 1) return false;
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  // Limites em bytes, como no validador da API: letras acentuadas contam mais de um.
  const bytes = (text: string) => new TextEncoder().encode(text).length;
  if (bytes(local) > 64 || bytes(domain) > 254) return false;
  if (!local.split('.').every(part => LOCAL_PART.test(part))) return false;

  const labels = domain.split('.');
  if (labels.length < 2 || !TOP_LEVEL_DOMAIN.test(labels[labels.length - 1])) return false;
  return labels.every(label =>
    label.length <= 63 &&
    DOMAIN_LABEL.test(label) &&
    !FULL_WIDTH.test(label) &&
    !label.startsWith('-') &&
    !label.endsWith('-'),
  );
}
