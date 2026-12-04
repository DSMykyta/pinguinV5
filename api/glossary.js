/**
 * ╔ PINGUIN NEXT — VERCEL GLOSSARY
 * ╠ ПРИЗНАЧЕННЯ: Захищений snapshot.
 * ║ ЗАЛЕЖНОСТІ: hosted-sheets.
 * ║ ПУБЛІЧНИЙ API: GET/POST /api/glossary.
 * ║ ПРИНЦИП: Авторизований запис тільки з явним серверним дозволом.
 * ╚
 */
import { createHostedSheetsHandler } from '../server/integrations/hosted-sheets.js';
export default createHostedSheetsHandler('glossary');
