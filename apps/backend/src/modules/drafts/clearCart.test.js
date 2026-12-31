import assert from 'node:assert/strict';
import test from 'node:test';

import Fastify from 'fastify';

import draftRoutes from './routes.js';

async function buildApp(t) {
  const app = Fastify();
  t.after(() => app.close());
  const asked = [];
  app.decorate('authenticate', async () => {});
  app.decorate('requireShop', async () => {});
  app.decorate('requireShopAdminPassword', async (request) => {
    asked.push(request.body);
    throw Object.assign(new Error('password needed'), { statusCode: 403 });
  });
  // Replaces the handler, so the test never reaches the database.
  app.addHook('onRoute', (route) => {
    if (route.url.endsWith('/bulk-delete')) {
      route.handler = async () => ({ ok: true });
    }
  });
  await app.register(draftRoutes, { prefix: '/drafts' });
  const send = (payload) => app.inject({ method: 'POST', url: '/drafts/bulk-delete', payload });
  return { asked, send };
}

test('clearing the whole cart needs the shop password', async (t) => {
  const { asked, send } = await buildApp(t);
  for (const body of [{ kind: 'availability_cart' }, { ids: [] }, { ids: 'x' }, {}]) {
    const res = await send(body);
    assert.equal(res.statusCode, 403, JSON.stringify(body));
  }
  assert.equal(asked.length, 4);
});

test('removing the lines of a finished booking does not ask', async (t) => {
  const { asked, send } = await buildApp(t);
  const res = await send({ ids: ['a', 'b'] });
  assert.equal(res.statusCode, 200);
  assert.equal(asked.length, 0);
});
