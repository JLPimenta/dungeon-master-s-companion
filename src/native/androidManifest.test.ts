import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* Recriar o projeto Android com o Capacitor devolve os valores inseguros do modelo. */
const parse = (path: string) => {
  const doc = new DOMParser().parseFromString(readFileSync(`android/app/src/main/${path}`, 'utf8'), 'text/xml');
  expect(doc.querySelector('parsererror')).toBeNull();
  return doc;
};

describe('segurança do AndroidManifest', () => {
  const app = parse('AndroidManifest.xml').querySelector('application')!;

  it('não deixa os dados do app irem para backup', () => {
    expect(app.getAttribute('android:allowBackup')).toBe('false');
    expect(app.getAttribute('android:dataExtractionRules')).toBe('@xml/data_extraction_rules');
    const rules = parse('res/xml/data_extraction_rules.xml');
    for (const section of ['cloud-backup', 'device-transfer']) {
      const domains = [...rules.querySelectorAll(`${section} > exclude`)].map(e => e.getAttribute('domain'));
      expect(domains).toEqual(expect.arrayContaining(['root', 'file', 'database', 'sharedpref', 'external']));
      expect(rules.querySelector(`${section} > include`)).toBeNull();
    }
  });

  it('não compartilha a tarefa com outros apps', () => {
    expect(app.getAttribute('android:taskAffinity')).toBe('');
    for (const activity of app.querySelectorAll('activity')) {
      expect(activity.getAttribute('android:taskAffinity') ?? '').toBe('');
    }
  });
});
