import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* Recriar o projeto iOS com o Capacitor devolve o modelo padrão, sem estes ajustes. */
const read = (path: string) => readFileSync(path, 'utf8');
const project = read('ios/App/App.xcodeproj/project.pbxproj');
const bundleIds = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = (.+);/g)].map(m => m[1]);

describe('projeto iOS', () => {
  it('os arquivos .plist são XML válido', () => {
    for (const file of ['Info.plist', 'PrivacyInfo.xcprivacy']) {
      const doc = new DOMParser().parseFromString(read(`ios/App/App/${file}`), 'text/xml');
      expect(doc.querySelector('parsererror')).toBeNull();
    }
  });

  it('o Info.plist recebe a volta do login do mesmo cliente do .env.ios', () => {
    const id = read('.env.ios').match(/^VITE_GOOGLE_IOS_CLIENT_ID=(.+)\.apps\.googleusercontent\.com\s*$/m)?.[1];
    expect(id).toBeTruthy();
    expect(read('ios/App/App/Info.plist')).toContain(`<string>com.googleusercontent.apps.${id}</string>`);
  });

  it('compila os arquivos próprios e abre a tela que respeita a área segura', () => {
    for (const file of ['SessionStoragePlugin.swift in Sources', 'RootViewController.swift in Sources', 'PrivacyInfo.xcprivacy in Resources']) {
      // Uma vez na lista de arquivos e outra na fase de compilação.
      expect(project.split(`/* ${file} */`)).toHaveLength(3);
      expect(existsSync(`ios/App/App/${file.split(' ')[0]}`)).toBe(true);
    }
    expect(read('ios/App/App/SceneDelegate.swift')).toContain('RootViewController()');
  });

  it('o workflow abre o mesmo identificador do projeto', () => {
    expect(new Set(bundleIds).size).toBe(1);
    expect(read('.github/workflows/ios-app.yml')).toContain(`BUNDLE_ID: ${bundleIds[0]}`);
  });
});
