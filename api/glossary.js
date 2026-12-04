/**
 * ╔ PINGUIN NEXT — VERCEL GLOSSARY
 * ╠ ПРИЗНАЧЕННЯ: Захищений snapshot.
 * ║ ЗАЛЕЖНОСТІ: hosted-sheets.
 * ║ ПУБЛІЧНИЙ API: GET /api/glossary.
 * ║ ПРИНЦИП: Read only.
 * ╚
 */
import { createHostedSheetsHandler } from '../server/integrations/hosted-sheets.js';
export default createHostedSheetsHandler('glossary');
