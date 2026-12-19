import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { RequestError } from './request.ts';
export function publicDeployment() {
  if(!process.env.SITE_URL)return process.env.NODE_ENV==='production';
  try{return !['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.SITE_URL||'http://localhost:3000').hostname);}catch{return true;}
}
function isValidCanonicalIPv4(ip: string): boolean {
  if (isIP(ip) !== 4) return false;
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^(0|[1-9][0-9]{0,2})$/.test(part)) return false;
    const n = Number(part);
    if (n < 0 || n > 255) return false;
  }
  return true;
}

function validateAndExtractHop(rawHop: string): string {
  const hop = rawHop.trim();
  if (!hop) throw new RequestError('Unable to validate this request.', 400);

  // Bracketed IPv6: [ipv6] or [ipv6]:port
  if (hop.startsWith('[')) {
    const closeBracket = hop.indexOf(']');
    if (closeBracket === -1) throw new RequestError('Unable to validate this request.', 400);
    const ipPart = hop.slice(1, closeBracket);
    const rest = hop.slice(closeBracket + 1);
    if (rest.length > 0) {
      if (!rest.startsWith(':')) throw new RequestError('Unable to validate this request.', 400);
      const portPart = rest.slice(1);
      if (!/^[0-9]{1,5}$/.test(portPart)) throw new RequestError('Unable to validate this request.', 400);
      const port = Number(portPart);
      if (port < 1 || port > 65535) throw new RequestError('Unable to validate this request.', 400);
    }
    if (!/^[0-9a-fA-F:.]+$/.test(ipPart) || isIP(ipPart) !== 6) {
      throw new RequestError('Unable to validate this request.', 400);
    }
    try {
      return new URL(`http://[${ipPart}]`).hostname;
    } catch {
      throw new RequestError('Unable to validate this request.', 400);
    }
  }

  // Brackets are forbidden outside of bracketed IPv6
  if (hop.includes('[') || hop.includes(']')) {
    throw new RequestError('Unable to validate this request.', 400);
  }

  // Colons present
  if (hop.includes(':')) {
    const colonCount = (hop.match(/:/g) || []).length;
    if (colonCount >= 2) {
      // Unbracketed IPv6 without port
      if (!/^[0-9a-fA-F:.]+$/.test(hop) || isIP(hop) !== 6) {
        throw new RequestError('Unable to validate this request.', 400);
      }
      try {
        return new URL(`http://[${hop}]`).hostname;
      } catch {
        throw new RequestError('Unable to validate this request.', 400);
      }
    }
    // Exactly 1 colon: IPv4 with port (e.g. 192.0.2.1:8080)
    const [ipPart, portPart] = hop.split(':');
    if (!/^[0-9]{1,5}$/.test(portPart)) throw new RequestError('Unable to validate this request.', 400);
    const port = Number(portPart);
    if (port < 1 || port > 65535) throw new RequestError('Unable to validate this request.', 400);
    if (!isValidCanonicalIPv4(ipPart)) throw new RequestError('Unable to validate this request.', 400);
    return ipPart;
  }

  // Canonical IPv4 without port
  if (!isValidCanonicalIPv4(hop)) {
    throw new RequestError('Unable to validate this request.', 400);
  }
  return hop;
}

// Trust only an explicit proxy header configured for a proxy that overwrites it.
// Multi-hop proxy chains are validated per hop and the outermost verified client IP is extracted.
// Never infer trust from X-Forwarded-For, Origin or a browser-generated identifier.
export function clientIdentity(request: Request) {
  if (publicDeployment() && (process.env.SESSION_SECRET?.length || 0) < 32) {
    throw new RequestError('Request protection is not configured.', 503);
  }
  if (publicDeployment() && process.env.NODE_ENV === 'production') {
    let secure = false;
    try {
      secure = new URL(process.env.SITE_URL || '').protocol === 'https:';
    } catch {}
    if (!secure) throw new RequestError('Secure site configuration is required.', 503);
  }

  const header = process.env.TRUSTED_CLIENT_IP_HEADER?.trim().toLowerCase();
  const rawHeader = header && /^[a-z0-9-]{1,80}$/.test(header) ? request.headers.get(header)?.trim() : undefined;

  let address: string;
  if (!rawHeader) {
    if (publicDeployment()) {
      throw new RequestError('Request protection is not configured. Please contact Hill Charity.', 503);
    }
    address = 'local-development';
  } else {
    const rawHops = rawHeader.split(',');
    if (rawHops.length === 0) {
      throw new RequestError('Unable to validate this request.', 400);
    }
    const validatedHops: string[] = [];
    for (const rawHop of rawHops) {
      validatedHops.push(validateAndExtractHop(rawHop));
    }
    address = validatedHops[0];
  }

  return createHmac('sha256', process.env.SESSION_SECRET || 'local-only').update(address).digest('hex');
}
