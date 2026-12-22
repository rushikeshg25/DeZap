import { makeWebhookClient } from 'helius-sdk/webhooks/client';

async function appendAddress(publicKey: string) {
  const { API_KEY, WEBHOOK_ID } = process.env;
  if (!API_KEY || !WEBHOOK_ID) throw new Error('Missing Helius configuration');
  if (typeof publicKey !== 'string' || !publicKey.trim()) throw new Error('Missing wallet address');

  const client = makeWebhookClient(API_KEY);
  const hook = await client.get(WEBHOOK_ID);
  if (hook.accountAddresses.includes(publicKey)) return hook;
  if (hook.accountAddresses.length >= 100_000) throw new Error('Webhook address limit reached');

  // PUT replaces the subscription. Preserve filters and authentication, but omit read-only fields.
  const { webhookURL, transactionTypes, webhookType, authHeader, accountAddresses } = hook;
  const { encoding, txnStatus, accountAddressOwners } = hook as typeof hook & {
    encoding?: string;
    txnStatus?: string;
    accountAddressOwners?: string[];
  };
  const update = {
    webhookURL, transactionTypes, webhookType, authHeader, encoding, txnStatus, accountAddressOwners,
    accountAddresses: [...accountAddresses, publicKey],
  };
  return client.update(WEBHOOK_ID, update);
}

// Serialize read-modify-write calls from concurrent sign-ins in this process.
let pending = Promise.resolve();
export function addUserToWebHook(publicKey: string) {
  const result = pending.then(() => appendAddress(publicKey));
  pending = result.then(() => {}, () => {});
  return result;
}
