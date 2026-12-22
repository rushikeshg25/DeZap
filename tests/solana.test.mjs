import assert from 'node:assert/strict';
import test from 'node:test';
import { addUserToWebHook } from '../apps/server/src/util/addUserToWebHook.ts';
import { getMetadata } from '../apps/server/src/util/getMetaData.ts';

const mint = 'So11111111111111111111111111111111111111112';

test('Solana RPC and Metaplex decode token metadata for notifications', async (t) => {
  // SPL mint and Metaplex metadata accounts encoded with the SDK serializers.
  const account = (owner, bytes) => ({
    owner, data: [bytes, 'base64'], lamports: 1, executable: false, rentEpoch: 0,
  });
  const accounts = [
    account('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQEIPAAAAAAAGAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='),
    account('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s',
      'BAabiFf+q4GE+2h/Y0YYwDXaxDncGus7VZig8AAAAAABBpuIV/6rgYT7aH9jRhjANdrEOdwa6ztVmKDwAAAAAAENAAAARXhhbXBsZSB0b2tlbgMAAABUU1QeAAAAaHR0cHM6Ly9leGFtcGxlLnRlc3QvaW5mby5qc29uAAAAAAEAAQIAAAAA'),
    null,
  ];
  const rpc = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).hostname, 'api.devnet.solana.com');
    const { method, params, id } = JSON.parse(options.body);
    assert.equal(method, 'getMultipleAccounts');
    assert.equal(params[0][0], mint);
    assert.equal(params[1].commitment, 'confirmed');
    return Response.json({ jsonrpc: '2.0', id, result: { context: { slot: 10 }, value: accounts } });
  });
  const token = JSON.parse(JSON.stringify(await getMetadata(mint)));
  assert.equal(token.name, 'Example token');
  assert.equal(token.symbol, 'TST');
  assert.equal(token.mint.decimals, 6);
  assert.equal(token.mint.supply.basisPoints, '1000000');
  assert.equal(token.uri, 'https://example.test/info.json');
  assert.equal(rpc.mock.callCount(), 1);
});

test('Helius updates preserve filters, existing addresses and concurrent registrations', async (t) => {
  process.env.API_KEY = 'fixture';
  process.env.WEBHOOK_ID = 'hook';
  const config = {
    webhookURL: 'https://example.test/webhook', webhookType: 'enhancedDevnet',
    authHeader: 'fixture', txnStatus: 'success', transactionTypes: ['TRANSFER'], encoding: 'jsonParsed',
  };
  let addresses = ['existing'];
  let writes = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(new URL(url).pathname, '/v0/webhooks/hook');
    if (options.method === 'PUT') {
      const { accountAddresses, ...fields } = JSON.parse(options.body);
      assert.deepEqual(fields, config);
      addresses = accountAddresses;
      writes++;
    } else {
      assert.equal(options.method, 'GET');
    }
    return Response.json({ ...config, webhookID: 'hook', wallet: 'owner', accountAddresses: addresses });
  });
  await Promise.all([addUserToWebHook(mint), addUserToWebHook('second'), addUserToWebHook(mint)]);
  assert.deepEqual(addresses, ['existing', mint, 'second']);
  assert.equal(writes, 2);
});

test('a failed webhook read never replaces the subscription or blocks a later sign-in', async (t) => {
  process.env.API_KEY = 'fixture';
  process.env.WEBHOOK_ID = 'hook';
  const methods = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    methods.push(options.method);
    if (methods.length === 1) return new Response('Unavailable', { status: 503 });
    return Response.json({ accountAddresses: [mint] });
  });
  await assert.rejects(addUserToWebHook(mint), /503/);
  await addUserToWebHook(mint);
  assert.deepEqual(methods, ['GET', 'GET']);
});
