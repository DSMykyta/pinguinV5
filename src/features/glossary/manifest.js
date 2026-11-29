/**
 * ╔════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY MANIFEST
 * ╠════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Маршрут тримовного реєстру.
 * ║ ЗАЛЕЖНОСТІ: Спільні UI механізми і Glossary.
 * ║ ПУБЛІЧНИЙ API: manifest.
 * ║ ПРИНЦИП: Без дублювання стилів, даних та фабрик.
 * ╚════════════════════════════════════════════════════════════════════════════╝
 */

import { loadGlossary } from '../../core/glossary.js';
export const manifest=Object.freeze({id:'glossary',title:'Глосарій',route:'/glossary',type:'collection',
  navigation:{icon:'layers',order:10},load:async()=>{await loadGlossary();return import('./index.js');}});
