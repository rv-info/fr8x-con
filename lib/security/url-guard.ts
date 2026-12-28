/**
 * lib/security/url-guard.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Centralized SSRF & Outbound URL Validation Utility.
 * Enforces HTTPS-only, rejects embedded credentials, private/loopback/link-local
 * IP ranges (including cloud metadata 169.254.169.254), and supports explicit
 * destination hostname allowlists.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface UrlValidationResult {
  allowed: boolean;
  url?: URL;
  reason?: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
]);

function isPrivateOrReservedIPv4(host: string): boolean {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some((n) => n < 0 || n > 255)) return true; // malformed
  if (a === 0) return true;                                     // 0.0.0.0/8
  if (a === 10) return true;                                    // 10.0.0.0/8
  if (a === 127) return true;                                   // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true;                      // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true;             // 172.16.0.0/12
  if (a === 192 && b === 168) return true;                      // 192.168.0.0/16
  if (a >= 224) return true;                                    // multicast / reserved
  return false;
}

function isPrivateOrReservedIPv6(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (!h.includes(':')) return false;
  if (h === '::' || h === '::1') return true;
  if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true;
  if (h.startsWith('::ffff:')) {
    const mapped = h.slice(7);
    if (isPrivateOrReservedIPv4(mapped)) return true;
  }
  return false;
}

export function validateOutboundUrl(
  rawUrl: string,
  options?: { allowedHosts?: string[]; allowHttp?: boolean }
): UrlValidationResult {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { allowed: false, reason: 'URL is required' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { allowed: false, reason: 'Invalid URL format' };
  }

  const allowedProtocols = options?.allowHttp ? ['https:', 'http:'] : ['https:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    return { allowed: false, reason: `Disallowed URL protocol: ${parsed.protocol}` };
  }

  if (parsed.username || parsed.password) {
    return { allowed: false, reason: 'Embedded credentials in URL are not allowed' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    return { allowed: false, reason: 'Internal or reserved hostname is blocked' };
  }

  if (isPrivateOrReservedIPv4(hostname) || isPrivateOrReservedIPv6(hostname)) {
    return { allowed: false, reason: 'Private, loopback, or metadata IP address is blocked' };
  }

  if (options?.allowedHosts && options.allowedHosts.length > 0) {
    const allowed = options.allowedHosts.map((h) => h.toLowerCase());
    const matched = allowed.some((entry) =>
      entry.startsWith('*.')
        ? hostname === entry.slice(2) || hostname.endsWith(entry.slice(1))
        : hostname === entry
    );
    if (!matched) {
      return { allowed: false, reason: `Hostname ${hostname} is not in allowlist` };
    }
  }

  return { allowed: true, url: parsed };
}
