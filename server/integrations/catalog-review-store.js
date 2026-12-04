/**
 * ╔ PINGUIN NEXT — CATALOG REVIEW STORE
 * ╠ ПРИЗНАЧЕННЯ: Записує completed у наявний reviews.json.
 * ║ ЗАЛЕЖНОСТІ: Node fs/crypto, jsonc-parser, GitHub Contents API.
 * ║ ПУБЛІЧНИЙ API: createLocalReviewStore(), createGitHubReviewStore(), completedIds().
 * ║ ПРИНЦИП: Зберігає тексти й форматування; повторює запис після конфлікту.
 * ╚
 */
import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import jsonc from 'jsonc-parser';

const path = 'src/features/catalog-review/reviews.json';
const githubUrl = 'https://api.github.com/repos/DSMykyta/pinguinV5/contents/' + path;
export const catalogReviewFile = new URL('../../' + path, import.meta.url);
export const reviewError = (status, message) => Object.assign(new Error(message), { status });

function paired(review) {
  return typeof review?.ua === 'string' && review.ua.trim() && typeof review?.ru === 'string' && review.ru.trim();
}
export function completedIds(reviews) {
  return Object.keys(reviews).filter(id => paired(reviews[id]) && reviews[id].completed === true);
}
function setFlag(source, id, completed) {
  if (typeof id !== 'string' || !/^[0-9]{1,24}$/.test(id) || typeof completed !== 'boolean') {
    throw reviewError(400, 'Неправильний ID або стан галочки.');
  }
  const reviews = JSON.parse(source);
  if (!Object.hasOwn(reviews, id) || !paired(reviews[id])) {
    throw reviewError(404, 'Немає двох готових описів для цього ID.');
  }
  if (reviews[id].completed === completed) return source;
  return jsonc.applyEdits(source, jsonc.modify(source, [id, 'completed'], completed, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol: source.includes('\r\n') ? '\r\n' : '\n' },
  }));
}

let localQueue = Promise.resolve();
export function createLocalReviewStore(file = catalogReviewFile) {
  return {
    async read() { return JSON.parse(await readFile(file, 'utf8')); },
    set(id, completed) {
      const next = localQueue.then(async () => {
        const source = await readFile(file, 'utf8');
        const updated = setFlag(source, id, completed);
        if (updated === source) return;
        const target = file instanceof URL ? file : pathToFileURL(file);
        const temp = new URL('reviews-' + randomUUID() + '.tmp', target);
        try { await writeFile(temp, updated, { flag: 'wx' }); await rename(temp, file); }
        finally { await unlink(temp).catch(() => {}); }
      });
      localQueue = next.catch(() => {});
      return next;
    },
  };
}

export function createGitHubReviewStore({ token, fetcher = globalThis.fetch }) {
  const headers = { Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' };
  async function getText() {
    const response = await fetcher(githubUrl + '?ref=work', {
      headers: { ...headers, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw reviewError(503, 'Сховище описів тимчасово недоступне.');
    return Buffer.from(await response.arrayBuffer());
  }
  return {
    async read() { return JSON.parse((await getText()).toString('utf8')); },
    async set(id, completed) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const bytes = await getText();
        const source = bytes.toString('utf8');
        const updated = setFlag(source, id, completed);
        if (updated === source) return;
        const sha = createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
        const response = await fetcher(githubUrl, {
          method: 'PUT',
          headers: { ...headers, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            message: 'Update catalog-review completion [skip ci]', branch: 'work', sha,
            content: Buffer.from(updated).toString('base64'),
          }),
        });
        if (response.ok) return;
        if (response.status !== 409 && response.status !== 422) {
          throw reviewError(503, 'Сховище описів не прийняло запис.');
        }
      }
      throw reviewError(409, 'Описи одночасно оновлюються. Повтори дію.');
    },
  };
}
