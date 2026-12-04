/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — NUTRITION REFERENCES                                                                          ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: NRV та точні інформаційні мітки речовин.                                                        ║
 * ║ ЗАЛЕЖНОСТІ: Nutrition Labels, Nutrition Quantity.                                                            ║
 * ║ ПУБЛІЧНИЙ API: getNutrientReferenceHints().                                                                  ║
 * ║ ПРИНЦИП: Референси дорослих, без IU або припущень про дозу.                                                  ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { normalizeNutritionLabel } from './nutrition-labels.js';
import { parseNutritionQuantity } from './nutrition-quantity.js';

const references=[
 ['a|а',.0008],['d|д|d2|d3',.000005],['e|е',.012],['k|к|k1|k2',.000075],['c|с',.08],['b1|в1',.0011],['b2|в2',.0014],['b3|в3|pp',.016],['b6|в6',.0014],['b9|в9',.0002],['b12|в12',.0000025],['b7|в7',.00005],['b5|в5',.006]
].map(([a,n])=>[new RegExp('^(?:вітамін|витамин|vitamin) (?:'+a+')$','u'),n]);
const minerals=[
 ['тіамін|тиамин|thiamine',.0011],['рибофлавін|рибофлавин|riboflavin',.0014],['ніацин|ниацин|niacin',.016],['піридоксин|пиридоксин|pyridoxine',.0014],['фолієва кислота|фолиевая кислота|folic acid',.0002],['біотин|биотин|biotin',.00005],['пантотенова кислота|пантотеновая кислота|pantothenic acid',.006],['калій|калий|potassium',2],['хлориди|хлориды|chlorides?',.8],['кальцій|кальций|calcium',.8],['фосфор|phosphorus',.7],['магній|магний|magnesium',.375],['залізо|железо|iron',.014],['цинк|zinc',.01],['мідь|медь|copper',.001],['марганець|марганец|manganese',.002],['фториди|фториды|fluoride',.0035],['селен|selenium',.000055],['хром|chromium',.00004],['молібден|молибден|molybdenum',.00005],['йод|іод|iodine',.00015]
].map(([a,n])=>[new RegExp('^(?:'+a+')$','u'),n]);

export function getNutrientReferenceHints(label, value) {
  const n = normalizeNutritionLabel(label);
  const q = parseNutritionQuantity(value);
  const result = [];
  const put = (label, detail = '') => result.push({ label, detail, tone: 'secondary' });
  const ref = [...references, ...minerals].find(([rx]) => rx.test(n.replace(/\s*\([^)]*\)$/u, '')));
  if (ref && q?.type === 'mass') put(Math.round(q.n / ref[1] * 100) + '% NRV', 'Референсна величина для дорослих, додаток 9. Не % маси порції.');
  if (/^(?:epa|епк|ейкозапентаєнова кислота|эйкозапентаеновая кислота)(?:\s*\([^)]*\))?$/u.test(n)) put('EPA', 'Ейкозапентаєнова кислота.');
  if (/^(?:dha|дгк|докозагексаєнова кислота|докозагексаеновая кислота)(?:\s*\([^)]*\))?$/u.test(n)) put('DHA', 'Докозагексаєнова кислота.');
  if (/(?:елементарн\p{L}*|элементарн\p{L}*|elemental)/u.test(n) && q?.type === 'mass') put('Elemental', 'Явно зазначена елементарна кількість.');
  return result;
}
