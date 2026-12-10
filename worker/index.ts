const DEFAULT_UPSTREAM_ORIGIN = 'https://dmxclub.ai.studio';

interface WorkerEnv {
  BACKEND_ORIGIN?: string;
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

const SKIP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-length',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
]);

function resolveUpstreamOrigin(env?: WorkerEnv): string {
  const raw = String(env?.BACKEND_ORIGIN || '').trim();
  if (!raw) return DEFAULT_UPSTREAM_ORIGIN;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' && parsed.hostname) {
      return parsed.origin;
    }
  } catch {
    // fallback to default
  }
  return DEFAULT_UPSTREAM_ORIGIN;
}

function rewriteSetCookieForCurrentHost(cookieValue: string): string {
  return cookieValue.replace(/;\s*domain=[^;]+/gi, '');
}

async function proxyApiRequest(request: Request, env: WorkerEnv): Promise<Response> {
  const upstreamOrigin = resolveUpstreamOrigin(env);
  const incomingUrl = new URL(request.url);
  const upstreamUrl = `${upstreamOrigin}${incomingUrl.pathname}${incomingUrl.search}`;

  const forwardHeaders = new Headers();
  request.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!SKIP_REQUEST_HEADERS.has(lower) && !lower.startsWith('cf-')) {
      forwardHeaders.set(key, value);
    }
  });

  const clientIp = request.headers.get('cf-connecting-ip');
  if (clientIp) {
    forwardHeaders.set('x-forwarded-for', clientIp);
    forwardHeaders.set('x-real-ip', clientIp);
  }
  forwardHeaders.set('origin', incomingUrl.origin);
  forwardHeaders.set('x-public-origin', incomingUrl.origin);
  forwardHeaders.set('x-forwarded-host', incomingUrl.host);
  forwardHeaders.set('x-forwarded-proto', incomingUrl.protocol.replace(':', '') || 'https');
  if (!forwardHeaders.has('x-requested-with')) {
    forwardHeaders.set('x-requested-with', 'SLGame-Client');
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method,
      headers: forwardHeaders,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const responseHeaders = new Headers();
    upstreamRes.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        lower === 'set-cookie' ||
        lower === 'transfer-encoding' ||
        lower === 'content-encoding' ||
        lower === 'content-length'
      ) {
        return;
      }
      if (lower === 'location' && value.startsWith(upstreamOrigin)) {
        responseHeaders.set(key, `${incomingUrl.origin}${value.slice(upstreamOrigin.length)}`);
        return;
      }
      responseHeaders.set(key, value);
    });

    const headersWithSetCookie = upstreamRes.headers as Headers & {
      getSetCookie?: () => string[];
    };
    const isForwardableCookie = (rawCookie: string): boolean => {
      const name = rawCookie.split('=')[0]?.trim().toLowerCase() || '';
      return Boolean(name) && name !== 'gaesa';
    };
    if (typeof headersWithSetCookie.getSetCookie === 'function') {
      for (const sc of headersWithSetCookie.getSetCookie()) {
        if (isForwardableCookie(sc)) {
          responseHeaders.append('set-cookie', rewriteSetCookieForCurrentHost(sc));
        }
      }
    } else {
      const singleSetCookie = upstreamRes.headers.get('set-cookie');
      if (singleSetCookie && isForwardableCookie(singleSetCookie)) {
        responseHeaders.append('set-cookie', rewriteSetCookieForCurrentHost(singleSetCookie));
      }
    }

    if (!responseHeaders.has('cache-control')) {
      responseHeaders.set('cache-control', 'no-store');
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: responseHeaders,
    });
  } catch {
    return new Response(
      JSON.stringify({ error: 'Unable to reach game backend right now. Please try again.' }),
      {
        status: 502,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'no-store',
        },
      }
    );
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return proxyApiRequest(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
