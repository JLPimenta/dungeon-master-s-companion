import { describe, expect, it } from 'vitest';
import { isPasswordStrong } from '@/components/auth/PasswordStrengthIndicator';
import { isValidEmail } from './accountValidation';

describe('isValidEmail', () => {
  it.each(['joao@exemplo.com', 'joao.luiz+rpg@exemplo.com.br', 'a_b-c@sub.dominio.io', 'joão@exemplo.com'])('aceita %s', email => {
    expect(isValidEmail(email)).toBe(true);
  });

  it.each([
    '', 'teste', 'teste@123', 'teste@', '@exemplo.com', 'teste@exemplo', 'teste@exemplo.c', 'a b@exemplo.com',
    'a..b@exemplo.com', '.a@exemplo.com', 'a@-exemplo.com', 'a@exemplo-.com', 'a@exemplo..com', 'a@b@exemplo.com',
    `${'a'.repeat(65)}@exemplo.com`,
  ])('recusa "%s"', email => {
    expect(isValidEmail(email)).toBe(false);
  });

  it('respeita o limite de 254 caracteres do @IsEmail da API', () => {
    const domain = `${'b'.repeat(60)}.${'c'.repeat(60)}.${'d'.repeat(60)}.com`;
    const atLimit = `${'a'.repeat(64)}@${'e'.repeat(2)}.${domain}`;
    expect(atLimit).toHaveLength(254);
    expect(isValidEmail(atLimit)).toBe(true);
    expect(isValidEmail(`${'a'.repeat(64)}@${'e'.repeat(3)}.${domain}`)).toBe(false);
  });
});

describe('isPasswordStrong segue a regra da API', () => {
  it.each(['Abc1234!', 'Abc1234@', 'Abc1234$', 'Abc1234%', 'Abc1234*', 'Abc1234?', 'Abc1234&'])('aceita %s', password => {
    expect(isPasswordStrong(password)).toBe(true);
  });

  // "Abc12345" é a senha do erro relatado: passava na tela e voltava com erro da API.
  it.each(['Abc12345', 'abc1234!', 'ABC1234!', 'Abcdefg!', 'Ab1!', 'Abc1234#', 'Abc 1234!', 'Ação1234!'])('recusa %s', password => {
    expect(isPasswordStrong(password)).toBe(false);
  });
});
