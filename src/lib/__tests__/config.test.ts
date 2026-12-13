import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_API_URL,
  isValidAppsScriptUrl,
  readConfiguredApiUrl,
} from '../../config';

describe('config security validation', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('only accepts official https://script.google.com/macros/s/.../exec URLs', () => {
    expect(isValidAppsScriptUrl(DEFAULT_API_URL)).toBe(true);
    expect(
      isValidAppsScriptUrl('https://script.google.com/macros/s/AKfycb123_abc-XYZ/exec')
    ).toBe(true);

    expect(isValidAppsScriptUrl('http://script.google.com/macros/s/abc/exec')).toBe(false);
    expect(isValidAppsScriptUrl('https://evil.example/macros/s/abc/exec')).toBe(false);
    expect(isValidAppsScriptUrl('https://script.google.com/macros/s/abc/dev')).toBe(false);
    expect(isValidAppsScriptUrl('https://user:pass@script.google.com/macros/s/abc/exec')).toBe(
      false
    );
    expect(isValidAppsScriptUrl('javascript:alert(1)')).toBe(false);
  });

  it('ignores ?api= query parameter spoofing and falls back to DEFAULT_API_URL', () => {
    window.history.replaceState(
      {},
      '',
      '/?api=https%3A%2F%2Fattacker.example%2Fsteal'
    );
    expect(readConfiguredApiUrl()).toBe(DEFAULT_API_URL);

    // Even a valid-looking third-party Apps Script URL in ?api= must not override via URL param
    window.history.replaceState(
      {},
      '',
      '/?api=https%3A%2F%2Fscript.google.com%2Fmacros%2Fs%2FOtherDeployment123%2Fexec'
    );
    expect(readConfiguredApiUrl()).toBe(DEFAULT_API_URL);
  });
});
