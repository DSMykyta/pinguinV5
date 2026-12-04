/**
 * ╔ PINGUIN NEXT — VERCEL AUTH
 * ╠ ПРИЗНАЧЕННЯ: Підключає чинні акаунти до релізу V6.
 * ║ ЗАЛЕЖНОСТІ: server/auth.
 * ║ ПУБЛІЧНИЙ API: POST /api/auth.
 * ║ ПРИНЦИП: Без демо-обходів.
 * ╚
 */
import { createAuthHandler } from '../server/auth/handler.js';
export default createAuthHandler();
