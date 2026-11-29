/**
 * ╔═══════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE CAPABILITIES                                                                 ║
 * ╠═══════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Конфігурація опційних механізмів генератора.                                         ║
 * ║ ЗАЛЕЖНОСТІ: Немає.                                                                                ║
 * ║ ПУБЛІЧНИЙ API: TABLE_GENERATOR_CAPABILITIES, resolveTableCapabilities().                          ║
 * ║ ПРИНЦИП: Один ключ вимикає поведінку, а не тільки вигляд.                                         ║
 * ╚═══════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

// Власник інструмента змінює true на false та перезавантажує сайт.
export const TABLE_GENERATOR_CAPABILITIES = Object.freeze({
  languageSwitch: true,           // Перемикач UA/RU та зміна мови.
  servingSpacing: true,          // Пробіли у розмірі порції.
  servingLanguageGuard: true,    // Мовні помилки та блокування копіювання.
  requiredServingGuard: true,    // Обов'язковий розмір порції.
  servingStructureGuard: true,   // Додатне число, відома одиниця та коректна структура.
  nutrientQuantityGuard: true,   // Числові значення другої колонки.
  nutrientQuantityLanguage: true,// UA/RU одиниці активності та кількості.
  adjacentSeparatorGuard: true,  // Заборона сусідніх розділювачів.
  magicServingTranslation: true,// Переклад порції при імпорті.
  magicTemplateNormalization: true, // Єдині назви шаблону при імпорті.
  magicIngredientBlock: true, // Один багаторядковий блок інгредієнтів.
  nutrientMassShare: true, // Масова частка нутрієнтів від порції.
  essentialAminoAcidHints: true, // EAA/BCAA в документі, EAA в «Магії».
  nutritionQualityHints: true, // Твердження, NRV та перевірки складу з main.
  nutritionQualityGuard: true, // Критичні QA-помилки блокують обидва формати.
});

export function resolveTableCapabilities(overrides = {}) {
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new TypeError('Expected table capabilities');
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (!Object.hasOwn(TABLE_GENERATOR_CAPABILITIES, key) || typeof value !== 'boolean') {
      throw new TypeError('Invalid table capability: ' + key);
    }
  }
  return Object.freeze({ ...TABLE_GENERATOR_CAPABILITIES, ...overrides });
}
