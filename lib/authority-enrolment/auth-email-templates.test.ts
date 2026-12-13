import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('authority authentication emails', () => {
  for (const name of ['magic-link', 'invite']) {
    it(`${name} delivers a code without an authentication link`, () => {
      const html = readFileSync(`supabase/templates/${name}.html`, 'utf8');
      expect(html.match(/{{\s*\.Token\s*}}/g)).toHaveLength(1);
      expect(html).not.toMatch(/\.ConfirmationURL|\.TokenHash|<a\s/i);
      expect(html).toContain('name="viewport"');
      expect(html).toContain('Do not share your code');
    });
  }
  it('pins the management script to staging and updates only the intended templates', () => {
    const script = readFileSync('scripts/authority-enrolment/auth-email-config.mjs', 'utf8');
    expect(script).toContain("const project = 'owvxggviughmpursepof'");
    expect(script).not.toContain('jgllsqixpfypunnstinl');
    expect(script).not.toContain("['confirmation'");
    expect(script).toContain("redirect: 'error'");
  });
});
