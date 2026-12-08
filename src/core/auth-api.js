/**
 * ╔ PINGUIN NEXT — AUTH API
 * ╠ ПРИЗНАЧЕННЯ: Єдиний клієнтський Auth transport.
 * ║ ЗАЛЕЖНОСТІ: Fetch, cookie session.
 * ║ ПУБЛІЧНИЙ API: requestAuth().
 * ║ ПРИНЦИП: Спільні компоненти та перевірена сервером сесія.
 * ╚
 */
export async function requestAuth(action, payload = {}) {
  const response = await fetch('/api/auth', {
    method:'POST', credentials:'same-origin', cache:'no-store',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({ action, ...payload }), signal:AbortSignal.timeout(25000),
  });
  if (!response.ok) {
    const error = await response.json().catch(()=>null);
    const code = typeof error?.code==='string' && /^(?:E[A-Z0-9_]+|UND_ERR_[A-Z_]+|BACKEND_[A-Z_]+|AbortError|TimeoutError|TypeError)$/.test(error.code) ? error.code : '';
    const message = response.status === 401 ? 'Невірний логін, пароль або завершена сесія.' :
      response.status === 403 ? 'Недостатньо прав доступу.' :
      response.status === 409 ? 'Логін уже існує або досягнуто ліміт записів.' :
      response.status === 400 ? 'Перевірте введені дані.' :
      response.status === 429 ? 'Забагато спроб. Спробуйте пізніше.' : 'Сервер входу недоступний.' + (code?' ('+code+')':'');
    throw Object.assign(new Error(message),{status:response.status});
  }
  return response.json();
}
