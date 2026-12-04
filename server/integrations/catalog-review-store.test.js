import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { serveReviewCompletion } from './catalog-review-handler.js';
import { completedIds, createLocalReviewStore, createGitHubReviewStore } from './catalog-review-store.js';

const original = {
  '188': { ua: 'Опис', ru: 'Описание', sources: ['https://example.com'] },
  '42': { ua: 'Інший', ru: 'Другой' },
  '8': { ua: 'Немає пари' },
};

test('one reviews.json retains descriptions while two clients set and clear flags', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'catalog-review-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'reviews.json');
  await writeFile(file, JSON.stringify(original));
  const first = createLocalReviewStore(file), second = createLocalReviewStore(file);
  await Promise.all([first.set('188', true), second.set('42', true)]);
  assert.deepEqual(completedIds(await first.read()), ['42', '188']);
  await second.set('188', false);
  assert.deepEqual(completedIds(await first.read()), ['42']);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), {
    ...original, '188': { ...original['188'], completed: false }, '42': { ...original['42'], completed: true },
  });
  await assert.rejects(first.set('8', true), { status: 404 });
  await assert.rejects(first.set('188', 'true'), { status: 400 });
});

test('GitHub conflict re-reads the latest editorial batch before saving completed', async () => {
  let reviews = original, nextConflict = true, writes = 0;
  const store = createGitHubReviewStore({ token: 'test', fetcher: async (url, init = {}) => {
    assert.match(url, /repos\/DSMykyta\/pinguinV5\/contents\/src\/features\/catalog-review\/reviews\.json/);
    const buffer = Buffer.from(JSON.stringify(reviews));
    if (init.method !== 'PUT') return new Response(buffer);
    const sha = createHash('sha1').update('blob ' + buffer.length + '\0').update(buffer).digest('hex');
    const body = JSON.parse(init.body);
    assert.equal(body.branch, 'work');
    assert.equal(body.sha, sha);
    writes++;
    if (nextConflict) {
      nextConflict = false;
      reviews = { ...reviews, '188': { ...reviews['188'], ua: 'Нова редакція' } };
      return Response.json({}, { status: 409 });
    }
    reviews = JSON.parse(Buffer.from(body.content, 'base64'));
    return Response.json({});
  }});
  await store.set('188', true);
  assert.equal(writes, 2);
  assert.equal(reviews['188'].ua, 'Нова редакція');
  assert.equal(reviews['188'].completed, true);
});


test('endpoint rejects cross-origin and disabled deployments before touching storage', async () => {
  let writes = 0;
  const store = { set: async () => { writes++; } };
  const origin = 'https://preview.example';
  const ok = { method: 'PUT', headers: { origin, 'content-type': 'application/json' },
    body: { id: '188', completed: true } };
  async function respond(req, options) {
    let data;
    const res = { setHeader() {}, end(content) { data = JSON.parse(content); } };
    await serveReviewCompletion(req, res, options);
    return [res.statusCode, data];
  }
  assert.equal((await respond({ ...ok, headers: { ...ok.headers, origin: 'https://other.example' } },
    { origin, store }))[0], 403);
  assert.equal((await respond(ok, { origin: null, store: null }))[0], 503);
  assert.equal(writes, 0);
  assert.deepEqual(await respond(ok, { origin, store }), [200, { id: '188', completed: true }]);
  assert.equal(writes, 1);
});
