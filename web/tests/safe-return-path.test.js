import { describe, expect, it } from 'vitest';
import { loginPath, safeReturnPath } from '../src/lib/safe-return-path.js';

describe('safeReturnPath', () => {
  it.each([
    ['/mon-compte', '/mon-compte'],
    ['/croquettes?bodySize=4&lifeStage=2', '/croquettes?bodySize=4&lifeStage=2'],
    ['/comparer?produits=12,15#tableau', '/comparer?produits=12,15#tableau'],
    ['/croquettes/../mon-compte', '/mon-compte'],
  ])('accepts the internal path %s', (value, expected) => {
    expect(safeReturnPath(value)).toBe(expected);
  });

  it.each([
    'https://site-malveillant.example',
    '//site-malveillant.example',
    '/\\site-malveillant.example',
    '\\\\site-malveillant.example',
    '/\t/site-malveillant.example',
    'javascript:alert(1)',
    'mon-compte',
    '',
    null,
    undefined,
  ])('refuses %s and uses the member area instead', (value) => {
    expect(safeReturnPath(value)).toBe('/mon-compte');
  });

  it('does not send back to the login or registration page', () => {
    expect(safeReturnPath('/connexion?retour=/mon-compte')).toBe('/mon-compte');
    expect(safeReturnPath('/inscription')).toBe('/mon-compte');
  });
});

describe('loginPath', () => {
  it('brings the visitor back to the page being viewed', () => {
    expect(loginPath('/croquettes?bodySize=4')).toBe('/connexion?retour=%2Fcroquettes%3FbodySize%3D4');
  });

  it('adds no return page from the home page or the login pages', () => {
    expect(loginPath('/')).toBe('/connexion');
    expect(loginPath('/connexion')).toBe('/connexion');
    expect(loginPath('/inscription')).toBe('/connexion');
  });
});
