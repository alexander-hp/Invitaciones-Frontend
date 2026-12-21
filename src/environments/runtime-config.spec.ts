import { resolveProductionConfig } from './runtime-config';

describe('Production runtime configuration', () => {
  it('uses a same-origin API by default and accepts a configured HTTPS API', () => {
    expect(resolveProductionConfig().apiUrl).toBe('/api');
    expect(resolveProductionConfig({ apiUrl: '/gateway/api/' }).apiUrl).toBe('/gateway/api');
    expect(resolveProductionConfig({ apiUrl: 'https://api.example.test/api/' }).apiUrl).toBe('https://api.example.test/api');
  });

  it('rejects insecure or ambiguous API targets', () => {
    for (const apiUrl of ['http://192.168.1.2/api', '//other.example.test/api', 'https://u:p@host.test/api',
      'https://host.test/api?x=1', 'javascript:alert(1)', '/\\other.test/api']) {
      expect(resolveProductionConfig({ apiUrl }).apiUrl).toBe('/api');
    }
  });
});
