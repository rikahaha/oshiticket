import {
  readView,
  isReference,
  readSnapshot,
  restore,
  write,
  writeMemories,
} from "./database.js?v=storage4";
import { exportBackup } from "./storage.js?v=storage4";
import { validateOrganizer } from "./organizer.js?v=organizer1";

// Publish new bindings only after the transaction succeeds. The UI never owns
// a second writable copy of the persisted collections.
export let lives = [],
  memories = { photos: [], anniversaries: [] };
export async function loadState() {
  ({ lives, memories } = await readView());
}
export async function saveMemories(next) {
  await writeMemories(next);
  await loadState();
}
export function saveOrganizer(next) {
  validateOrganizer(next, isReference);
  return saveMemories(next);
}
export async function commit(next) {
  await write(next);
  await loadState();
}
export async function replaceAll(next, diary) {
  await restore(next, diary);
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
