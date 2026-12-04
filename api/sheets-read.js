/**
 * ╔ PINGUIN NEXT — VERCEL SHEETS READ
 * ╠ ПРИЗНАЧЕННЯ: Захищений доступ до дозволених реєстрів.
 * ║ ЗАЛЕЖНОСТІ: hosted-sheets.
 * ║ ПУБЛІЧНИЙ API: GET /api/sheets-read.
 * ║ ПРИНЦИП: Read only.
 * ╚
 */
import { createHostedSheetsHandler } from '../server/integrations/hosted-sheets.js';
export default createHostedSheetsHandler('sheet');
