import {
  readView,
  isReference,
  readSnapshot,
  restore,
} from "./database.js?v=storage4";
import { linkArtists } from "./identity.js";
import { exportBackup } from "./storage.js?v=storage4";
import { validateOrganizer } from "./organizer.js?v=organizer1";

// Publish new bindings only after the transaction succeeds. The UI never owns
// a second writable copy of the persisted collections.
export let lives = [],
  memories = { photos: [], anniversaries: [] };
export async function loadState() {
  const view = await readView();
  ({ lives, memories } = linkArtists(view.lives, view.memories, true));
}
export async function saveMemories(next) {
  await replaceAll(lives, next);
}
export function saveOrganizer(next) {
  validateOrganizer(next, isReference);
  return saveMemories(next);
}
export async function commit(next) {
  await replaceAll(next, memories);
}
export async function replaceAll(next, diary) {
  const linked = linkArtists(next, diary, !diary.artistDirectory);
  validateOrganizer(linked.memories, isReference);
  await restore(linked.lives, linked.memories);
  await loadState();
}
export async function backup() {
  const data = await readSnapshot();
  return exportBackup(data.lives, data.memories);
}
export function update(id, patch) {
  return commit(lives.map((l) => (l.id === id ? { ...l, ...patch } : l)));
}
export function changeRound(l, id, patch) {
  return update(l.id, {
    rounds: l.rounds.map((r) => (r.id === id ? { ...r, ...patch } : r)),
  });
}
