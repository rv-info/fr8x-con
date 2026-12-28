import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateOutboundUrl } from '../lib/security/url-guard.ts';

describe('validateOutboundUrl (SSRF protection)', () => {
  it('allows valid HTTPS URLs on public hosts', () => {
    const res = validateOutboundUrl('https://haarbaqeuuirwkhmefev.supabase.co/storage/v1/object');
    assert.equal(res.allowed, true);
    assert.equal(res.url?.hostname, 'haarbaqeuuirwkhmefev.supabase.co');
  });

  it('blocks non-HTTPS protocols by default', () => {
    assert.equal(validateOutboundUrl('http://example.com/a').allowed, false);
    assert.equal(validateOutboundUrl('file:///etc/passwd').allowed, false);
    assert.equal(validateOutboundUrl('javascript:alert(1)').allowed, false);
    assert.equal(validateOutboundUrl('data:text/html,hi').allowed, false);
  });

  it('blocks embedded credentials', () => {
    assert.equal(validateOutboundUrl('https://user:pass@example.com/a').allowed, false);
  });

  it('blocks loopback, private RFC1918, metadata, and internal hostnames', () => {
    const blocked = [
      'https://localhost/admin',
      'https://127.0.0.1/internal',
      'https://10.0.0.5/secret',
      'https://172.16.1.10/db',
      'https://192.168.1.1/router',
      'https://169.254.169.254/latest/meta-data/',
      'https://[::1]/local',
      'https://[fe80::1]/link',
      'https://metadata.google.internal/computeMetadata/v1/',
      'https://service.internal/api',
    ];
    for (const url of blocked) {
      assert.equal(validateOutboundUrl(url).allowed, false, `Expected blocked: ${url}`);
    }
  });

  it('enforces explicit hostname allowlists including wildcards', () => {
    const opts = { allowedHosts: ['*.supabase.co', 'api.zeptomail.in'] };
    assert.equal(validateOutboundUrl('https://haarbaqeuuirwkhmefev.supabase.co/x', opts).allowed, true);
    assert.equal(validateOutboundUrl('https://api.zeptomail.in/v1.1/email', opts).allowed, true);
    assert.equal(validateOutboundUrl('https://evil.example.com/x', opts).allowed, false);
  });
});
