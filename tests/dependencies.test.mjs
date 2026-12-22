import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('the locked wallet and server dependencies exclude the unpatched native bigint binding', () => {
  const lock = readFileSync(new URL('../yarn.lock', import.meta.url), 'utf8');
  assert.equal(/^"?bigint-buffer@/m.test(lock), false);
});

test('the server can load generated Prisma enums at runtime', async () => {
  const server = JSON.parse(readFileSync(new URL('../apps/server/package.json', import.meta.url), 'utf8'));
  assert.ok(server.dependencies['@repo/db'], 'tsup must leave Prisma external to the server bundle');
  const { TransactionType } = await import('@repo/db/types');
  assert.equal(TransactionType.SPL_TOKEN, 'SPL_TOKEN');
});
