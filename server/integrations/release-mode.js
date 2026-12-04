/**
 * ╔ PINGUIN NEXT — HOSTED RELEASE MODE
 * ╠ ПРИЗНАЧЕННЯ: Визначає звичайний work Preview та release Preview.
 * ║ ЗАЛЕЖНОСТІ: Vercel system environment.
 * ║ ПУБЛІЧНИЙ API: isWorkPreview().
 * ║ ПРИНЦИП: Production ніколи не включає демо.
 * ╚
 */
export function isWorkPreview(environment) {
  return environment.VERCEL_ENV==='preview' && environment.VERCEL_GIT_COMMIT_REF==='work' &&
    environment.PG_RELEASE_MODE!=='release';
}
