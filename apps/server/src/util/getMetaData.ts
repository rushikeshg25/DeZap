import { fetchDigitalAsset, mplTokenMetadata } from '@metaplex-foundation/mpl-token-metadata';
import { publicKey, unwrapOption } from '@metaplex-foundation/umi';
import { createUmi } from '@metaplex-foundation/umi-bundle-defaults';
import { clusterApiUrl } from '@solana/web3.js';

export async function getMetadata(mintAddress: string) {
  const umi = createUmi(clusterApiUrl('devnet'), {
    commitment: 'confirmed',
    fetch: globalThis.fetch,
  }).use(mplTokenMetadata());
  const { mint, metadata, edition } = await fetchDigitalAsset(umi, publicKey(mintAddress));

  // Keep the fields used by notifications and expose only JSON-safe account data.
  // Return the URI without fetching arbitrary URLs supplied by token creators.
  return {
    model: edition ? 'nft' : 'sft',
    address: mint.publicKey,
    metadataAddress: metadata.publicKey,
    updateAuthorityAddress: metadata.updateAuthority,
    name: metadata.name,
    symbol: metadata.symbol,
    uri: metadata.uri,
    json: null,
    jsonLoaded: false,
    isMutable: metadata.isMutable,
    primarySaleHappened: metadata.primarySaleHappened,
    sellerFeeBasisPoints: metadata.sellerFeeBasisPoints,
    creators: unwrapOption(metadata.creators) ?? [],
    tokenStandard: unwrapOption(metadata.tokenStandard),
    collection: unwrapOption(metadata.collection),
    editionNonce: unwrapOption(metadata.editionNonce),
    mint: {
      model: 'mint',
      address: mint.publicKey,
      decimals: mint.decimals,
      mintAuthorityAddress: unwrapOption(mint.mintAuthority),
      freezeAuthorityAddress: unwrapOption(mint.freezeAuthority),
      supply: { basisPoints: mint.supply.toString() },
    },
  };
}
