import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';

async function authConfig() {
  let config;
  const source = stripTypeScriptTypes(readFileSync(new URL('../apps/client/lib/auth.ts', import.meta.url), 'utf8'));
  const module = new vm.SourceTextModule(source);
  const mocks = {
    'next-auth': { default: value => { config = value; return {}; } },
    'next-auth/providers/credentials': { default: value => value },
    './SigninMessage': { SigninMessage: class {} },
    '@repo/db': { default: {} },
  };
  await module.link(name => new vm.SyntheticModule(Object.keys(mocks[name]), function () {
    for (const [key, value] of Object.entries(mocks[name])) this.setExport(key, value);
  }));
  await module.evaluate();
  return config;
}

test('session updates cannot replace signed user identity or token claims', async () => {
  const config = await authConfig();
  const token = { sub: 'owner', id: 'owner', publicKey: 'owner-wallet', exp: 123 };
  const result = await config.callbacks.jwt({ token, trigger: 'update', session: {
    user: { sub: 'victim', id: 'victim', publicKey: 'victim-wallet', exp: 9999999999 },
  } });
  assert.deepEqual(result, { sub: "owner", id: "owner", publicKey: "owner-wallet", exp: 123 });
});

test('initial sign-in retains the server-verified identity', async () => {
  const config = await authConfig();
  const result = await config.callbacks.jwt({ token: { sub: 'owner' }, user: { id: 'owner', publicKey: 'wallet' } });
  assert.equal(result.id, 'owner');
  assert.equal(result.publicKey, 'wallet');
});
