const ROUTES = {
  dafacai: 'https://dafacai.wupengbo125.workers.dev',
  jide: 'https://jide.wupengbo125.workers.dev',
  buddha: 'https://buddha.wupengbo125.workers.dev',
  'mindful-games': 'https://mindful-games.wupengbo125.workers.dev'
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const sub = url.hostname.split('.')[0];
    const origin = ROUTES[sub];
    if (!origin) {
      return new Response('Unknown gateway prefix: ' + sub, { status: 404 });
    }

    const target = new URL(url.pathname + url.search, origin);
    const headers = new Headers(request.headers);
    headers.delete('host');

    const init = {
      method: request.method,
      headers,
      redirect: 'manual'
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }

    return fetch(new Request(target.toString(), init));
  }
};
