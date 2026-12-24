/*
  sw.js: a service worker, the program that lets the game start without internet.

  The browser keeps it even when the page is closed, and it stands between the page and the internet:

    install    saves all files of the game on the device, once
    fetch      the page asks for a file: it gets the saved copy
    activate   a new version takes over: files that nobody needs any more are deleted

  Every file is saved under its name and its fingerprint (offline_files.js). A changed file has another fingerprint, so
  a new version loads only what has changed, and the old one still finds all its own files until the game is closed.
*/
importScripts('offline_files.js'); // gives us FILES: { 'pace.js': its fingerprint, ... }

const STORE = 'flamingo-road';
const HOME = registration.scope; // the address of the folder this file is in
const AT_ONCE = 6; // so many files are loaded at the same time

// the page says which graphics it draws: sw.js?set=smooth or sw.js?set=full. Phones need only the small pictures
const smooth = new URL(location).searchParams.get('set') === 'smooth';
const onlyFull = name => name.startsWith('pictures/') && !/^pictures\/(small|skies)\//.test(name);
const needed = Object.keys(FILES).filter(name => !(smooth && onlyFull(name)));

const savedAs = name => `${HOME}${name}?${FILES[name]}`;

addEventListener('install', e => e.waitUntil(saveAll()));
addEventListener('activate', e => e.waitUntil(tidyUp().then(() => clients.claim())));
addEventListener('fetch', e => {
  const { method, url } = e.request,
    address = url.split(/[?#]/)[0];
  if (method !== 'GET' || !address.startsWith(HOME)) return;
  const name = address.slice(HOME.length) || 'index.html';
  if (Object.hasOwn(FILES, name)) e.respondWith(answer(name, e.request));
});

async function answer(name, request) {
  const store = await caches.open(STORE);
  return (await store.match(savedAs(name))) || fetch(request);
}

// If one file fails, all of this counts as failed, and the browser tries again at the next visit. What is already saved
// stays, so it goes on from there
async function saveAll() {
  const store = await caches.open(STORE),
    have = new Set((await store.keys()).map(request => request.url)),
    missing = needed.filter(name => !have.has(savedAs(name))),
    all = missing.length;
  let done = 0;
  const saveSome = async () => {
    while (missing.length) {
      await save(store, missing.pop());
      tell(++done / all);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, saveSome));
}

async function save(store, name) {
  const found = await fetch(HOME + name, { cache: 'no-cache' }); // no-cache: ask whether there is a newer one
  if (!found.ok) throw new Error(`${name}: ${found.status}`);
  const bytes = await found.arrayBuffer();
  // for some minutes after an update the server can still send an old file. That must not get into the new version
  if ((await fingerprint(bytes)) !== FILES[name]) throw new Error(`${name} is not the right version`);
  await store.put(
    savedAs(name),
    new Response(bytes, { headers: { 'Content-Type': found.headers.get('Content-Type') } }),
  );
}
// the same sum as in tools/make_offline.py
async function fingerprint(bytes) {
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...sum.slice(0, 8)].map(n => n.toString(16).padStart(2, '0')).join('');
}

// tells the page how much is saved, from 0 to 1
async function tell(part) {
  for (const page of await clients.matchAll({ includeUncontrolled: true })) page.postMessage({ saved: part });
}

async function tidyUp() {
  const store = await caches.open(STORE),
    keep = new Set(needed.map(savedAs));
  for (const request of await store.keys()) if (!keep.has(request.url)) await store.delete(request);
}
