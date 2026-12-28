import { upgrade } from "./domain.js?v=ink1";
import { emptyMemories } from "./memories.js?v=organizer1";

const groups = ["photos", "anniversaries", "profiles", "memos"];
const key = (...parts) => JSON.stringify(parts);

// Keep ordering separate from the records. Image keys are local to the owner.
function split(lives, memories) {
  const rows = new Map(),
    images = new Map();
  function image(id, src) {
    if (
      !isReference(src) &&
      (typeof src !== "string" || !/^data:image\/[\w.+-]+;base64,/i.test(src))
    )
      throw Error("image");
    images.set(id, src);
    return id;
  }
  function row(id, value) {
    if (rows.has(id)) throw Error("duplicate record");
    rows.set(id, value);
    return id;
  }
  function record(group, item) {
    const name = group === "profiles" ? item.name : item.id;
    if (typeof name !== "string") throw Error("missing id");
    const id = key(group, name);
    const value = { ...item };
    if (group === "lives") {
      value.rounds = item.rounds.map((round) =>
        row(key("round", name, round.id), round),
      );
      value.images = item.images.map((file, i) => ({
        ...file,
        src: image(key(group, name, i), file.src),
      }));
      if (item.ticketAccess)
        value.ticketAccess = row(key("ticket", name), item.ticketAccess);
    }
    if (group === "photos") value.src = image(id, item.src);
    if (group === "profiles" && item.avatar)
      value.avatar = image(id, item.avatar);
    if (group === "memos")
      value.images = item.images.map((src, i) =>
        image(key(group, name, i), src),
      );
    return row(id, value);
  }
  const order = lives.map((live) => record("lives", live));
  const meta = { ...memories };
  for (const group of groups) {
    if (memories[group] !== undefined)
      meta[group] = memories[group].map((item) => record(group, item));
  }
  row("index", { order, meta });
  return { rows, images };
}

function join({ rows, images }) {
  function requireKey(map, id) {
    if (!map.has(id)) throw Error("missing record");
    return map.get(id);
  }
  const row = (id) => requireKey(rows, id);
  const image = (id) => requireKey(images, id);
  const { order, meta } = row("index");
  const lives = order.map((id) => {
    const live = { ...row(id) };
    live.rounds = live.rounds.map(row);
    live.images = live.images.map((file) => ({
      ...file,
      src: image(file.src),
    }));
    if (live.ticketAccess) live.ticketAccess = row(live.ticketAccess);
    return live;
  });
  const memories = { ...meta };
  for (const group of groups) {
    if (!meta[group]) continue;
    memories[group] = meta[group].map((id) => {
      const item = { ...row(id) };
      if (group === "photos") item.src = image(item.src);
      if (group === "profiles" && item.avatar) item.avatar = image(item.avatar);
      if (group === "memos") item.images = item.images.map(image);
      return item;
    });
  }
  return { lives, memories };
}

function blob(src) {
  const comma = src.indexOf(",");
  const encoded = src.slice(comma + 1);
  const type = src.slice("data:".length, comma - ";base64".length);
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(encoded)
    : Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type });
}

export function dataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// All writes, including cleanup and the revision increment, share one transaction.
function persist(tx, before, after, revision) {
  for (const name of ["rows", "images"]) {
    const store = tx.objectStore(name);
    const previous = before?.[name] ?? new Map();
    for (const id of previous.keys())
      if (!after[name].has(id)) store.delete(id);
    for (const [id, value] of after[name]) {
      const old = previous.get(id);
      if (name === "images") {
        if (old !== value) store.put(blob(value), id);
      } else if (JSON.stringify(old) !== JSON.stringify(value))
        store.put(value, id);
    }
  }
  tx.objectStore("data").put(revision, "revision");
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("oshi-ticket", 2);
    let failure;
    request.onblocked = () => window.dispatchEvent(new Event("oshi-blocked"));
    request.onerror = () => reject(failure || request.error);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onupgradeneeded = (event) => {
      const db = request.result,
        tx = request.transaction;
      const data = event.oldVersion
        ? tx.objectStore("data")
        : db.createObjectStore("data");
      db.createObjectStore("rows");
      db.createObjectStore("images");
      const lives = data.get("lives"),
        memories = data.get("memories");
      // Requests run in order. Stay inside the upgrade transaction so a failed
      // conversion or quota error rolls back the schema and both legacy keys.
      memories.onsuccess = () => {
        try {
          const next = split(
            (lives.result ?? []).map(upgrade),
            memories.result ?? emptyMemories(),
          );
          persist(tx, null, next, 0);
          data.delete("lives");
          data.delete("memories");
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.onabort = () => {
        failure ||= tx.error;
      };
    };
  });
}

function transaction(db, mode, work) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["data", "rows", "images"], mode);
    let result, failure;
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(failure || tx.error);
    const revision = tx.objectStore("data").get("revision");
    revision.onsuccess = () => {
      try {
        if (!Number.isSafeInteger(revision.result)) throw Error("revision");
        result = work(tx, revision.result);
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
  });
}

// References are session-local. Never accept them in an imported backup.
let references = new Map();
export const isReference = (src) => references.has(src);

function indexImages(state) {
  const next = new Map();
  for (const [id, src] of state.images) {
    const token =
      references.get(src) === id ? src : "image:" + crypto.randomUUID();
    next.set(token, id);
    state.images.set(id, token);
  }
  references = next;
}

async function load(lazy) {
  const db = await openDatabase();
  const snapshot = await transaction(db, "readonly", (tx, revision) => {
    const rows = new Map(),
      images = new Map();
    for (const [name, target] of [
      ["rows", rows],
      ["images", images],
    ]) {
      const store = tx.objectStore(name);
      // Read keys and metadata in batches. The UI never fetches image values here.
      const keys = store.getAllKeys();
      const values = lazy && name === "images" ? null : store.getAll();
      (values ?? keys).onsuccess = () => {
        keys.result.forEach((id, i) => target.set(id, values?.result[i]));
      };
    }
    return { db, revision, rows, images, lazy };
  });
  if (lazy) indexImages(snapshot);
  else
    for (const [id, file] of snapshot.images)
      snapshot.images.set(id, await dataURL(file));
  return snapshot;
}

let initial;
const current = (lazy = false) => (initial ??= load(lazy));

function imageRequest(state, action) {
  return transaction(state.db, "readonly", (tx, revision) => {
    if (state.revision !== revision) throw Error("stale");
    return action(tx.objectStore("images"));
  });
}

export async function resolveImage(src) {
  if (!isReference(src)) return src;
  const id = references.get(src);
  const state = await current();
  const request = await imageRequest(state, (store) => store.get(id));
  if (!request.result) throw Error("missing image");
  return dataURL(request.result);
}

export async function readView() {
  const state = await current(true);
  return join({ rows: structuredClone(state.rows), images: state.images });
}

// Backups use one consistent revision, even if another tab writes mid-export.
export async function readSnapshot() {
  const state = await current();
  if (!state.lazy) return readView();
  const requests = await imageRequest(state, (store) =>
    Array.from(state.images.keys(), (id) => [id, store.get(id)]),
  );
  const images = new Map();
  for (const [id, request] of requests)
    images.set(id, await dataURL(request.result));
  return join({ rows: structuredClone(state.rows), images });
}
export const read = async () => (await readSnapshot()).lives;
export const readMemories = async () => (await readSnapshot()).memories;

export async function restore(lives, memories) {
  const before = await current();
  const existing = join(before);
  const after = split(lives ?? existing.lives, memories ?? existing.memories);
  after.rows = structuredClone(after.rows);
  // Deleting an attachment can shift later array positions. Read moved bytes
  // before opening the write transaction, then check the revision again.
  for (const [id, src] of after.images) {
    if (isReference(src) && before.images.get(id) !== src) {
      after.images.set(id, await resolveImage(src));
    }
  }
  await transaction(before.db, "readwrite", (tx, revision) => {
    if (revision !== before.revision) throw Error("stale");
    persist(tx, before, after, revision + 1);
  });
  if (before.lazy) indexImages(after);
  initial = Promise.resolve({
    ...before,
    ...after,
    revision: before.revision + 1,
  });
}
export const write = (lives) => restore(lives, undefined);
export const writeMemories = (memories) => restore(undefined, memories);

// Device appearance is independent of record revisions, backups and image references.
export const wallpaperPreference = (value) =>
  devicePreference("wallpaper", value);
export const recapPreference = (value) =>
  devicePreference("recap-design", value);
async function devicePreference(key, value) {
  const { db } = await current(true);
  return new Promise((resolve, reject) => {
    const reading = value === undefined;
    const tx = db.transaction("data", reading ? "readonly" : "readwrite");
    const data = tx.objectStore("data");
    const request = reading
      ? data.get(key)
      : value === null
        ? data.delete(key)
        : data.put(value, key);
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}
