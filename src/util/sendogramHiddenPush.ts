import { PUSH_IDB_STORE } from './browser/idb';
import { hashPushValue } from './push';

const PREFIX = 'sendogram:hidden-push:v1:';

// Store chat hashes rather than raw peer IDs, scoped to the existing push identity.
export function setHiddenPushRules(userHash: string, chatIds: string[]) {
  return setHiddenPushRulesForIdentities([userHash], chatIds);
}

export async function setHiddenPushRulesForIdentities(userHashes: string[], chatIds: string[]) {
  const hashes = await Promise.all(chatIds.map((id) => hashPushValue(id)));
  await PUSH_IDB_STORE.setMany(userHashes.map((hash) => [PREFIX + hash, hashes]));
}

export async function shouldSuppressHiddenPush(userHash: string, chatId?: string) {
  const hashes = await PUSH_IDB_STORE.get<string[]>(PREFIX + userHash);
  if (!hashes?.length) return false;
  // A background encrypted push may not identify a chat without unlocking the client.
  // Do not display an ambiguous notification while any hidden chats exist for this account.
  return !chatId || hashes.includes(await hashPushValue(chatId));
}
