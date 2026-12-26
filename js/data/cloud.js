// Keeps the signed-in person's rows in memory, in this browser and in Supabase.
// A row is { collection, id, data }. Changes show at once and are sent in the background.
import { supabase } from "./session.js";

const MAX_WRITES_AT_ONCE = 4;
const MAX_RETRIES = 5;

let user = null;
let rows = {}; // rows[collection][id] = data
let activeWrites = 0;
const unsaved = new Map(); // "collection/id" -> data, or null for a deleted row
const queue = [];
const changeListeners = new Set();
const errorListeners = new Set();

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cacheKey = () => `tbr-${user.id}`;

export const onChange = (listener) => changeListeners.add(listener);
export const onSaveError = (listener) => errorListeners.add(listener);
export const getRows = (collection) => rows[collection] ?? {};

function setRow(target, key, data) {
  const slash = key.indexOf("/");
  const collection = key.slice(0, slash);
  const id = key.slice(slash + 1);
  target[collection] ??= {};
  if (data) target[collection][id] = data;
  else delete target[collection][id];
}

function changed() {
  try {
    localStorage.setItem(cacheKey(), JSON.stringify(rows));
  } catch {}
  changeListeners.forEach((listener) => listener());
}

async function download() {
  const { data, error } = await supabase.from("docs").select("collection,id,data").limit(5000);
  if (error) throw error;
  const fresh = {};
  for (const row of data) setRow(fresh, `${row.collection}/${row.id}`, row.data);
  // Anything still being sent is newer than what was just downloaded.
  for (const [key, value] of unsaved) setRow(fresh, key, value);
  rows = fresh;
  changed();
}

/** Shows the copy kept in this browser. Returns false if there is none. */
export function openSavedCopy(signedInUser) {
  user = signedInUser;
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey()));
    if (!saved?.books) return false;
    rows = saved;
  } catch {
    return false;
  }
  changed();
  return true;
}

/** Opens the saved copy and updates it in the background, or waits for the first download. */
export async function openCloud(signedInUser) {
  const alreadyOpen = user?.id === signedInUser.id && Boolean(rows.books);
  if (alreadyOpen || openSavedCopy(signedInUser)) download().catch(() => {});
  else await download();
  watchForChanges();
}

function watchForChanges() {
  let timer;
  const refresh = () => {
    clearTimeout(timer);
    timer = setTimeout(() => download().catch(() => {}), 250);
  };
  const mine = { event: "*", schema: "public", table: "docs", filter: `user_id=eq.${user.id}` };
  supabase.channel("mine").on("postgres_changes", mine, refresh).subscribe();
  document.addEventListener("visibilitychange", () => !document.hidden && refresh());
  addEventListener("online", refresh);
}

/** Saves several rows of one collection: [[id, data], ...]. Use null as the data to delete a row. */
export function saveRows(collection, entries) {
  for (const [id, data] of entries) {
    const key = `${collection}/${id}`;
    setRow(rows, key, data);
    if (!unsaved.has(key)) queue.push(key);
    unsaved.set(key, data);
  }
  changed();
  sendQueue();
}

function sendQueue() {
  while (activeWrites < MAX_WRITES_AT_ONCE && queue.length) {
    activeWrites++;
    send(queue.shift()).finally(() => {
      activeWrites--;
      sendQueue();
    });
  }
}

async function send(key) {
  const data = unsaved.get(key);
  for (let attempt = 0; ; attempt++) {
    const { error, status } = await upload(key, data);
    if (!error) break;
    const worthRetrying = !status || status === 401 || status === 429 || status >= 500;
    if (!worthRetrying || attempt === MAX_RETRIES) {
      unsaved.delete(key);
      errorListeners.forEach((listener) => listener(error));
      download().catch(() => {}); // show what is really saved
      return;
    }
    await wait(500 * 2 ** attempt + Math.random() * 300);
  }
  // It may have changed again while it was being sent.
  if (unsaved.get(key) === data) unsaved.delete(key);
  else queue.push(key);
}

async function upload(key, data) {
  const slash = key.indexOf("/");
  const row = { user_id: user.id, collection: key.slice(0, slash), id: key.slice(slash + 1) };
  const table = supabase.from("docs");
  try {
    return await (data
      ? table.upsert({ ...row, data, updated_at: new Date().toISOString() })
      : table.delete().match(row));
  } catch (error) {
    return { error, status: 0 };
  }
}

/** Resolves once everything is saved, or after a few seconds if the connection is too slow. */
export async function whenSaved(patienceMs = 5000) {
  const deadline = Date.now() + patienceMs;
  while (unsaved.size && Date.now() < deadline) await wait(100);
}

/** Removes this browser's copy, for signing out. */
export function forgetLocalCopy() {
  try {
    localStorage.removeItem(cacheKey());
  } catch {}
}
