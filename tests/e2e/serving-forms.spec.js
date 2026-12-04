/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SERVING FORMS E2E
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевірка порядку вкладок, пошуку і редактора форм.
 * ║ ЗАЛЕЖНОСТІ: Playwright, контрольований snapshot.
 * ║ ПУБЛІЧНИЙ API: npm run test:e2e.
 * ║ ПРИНЦИП: Спільні UI і чинний snapshot; без власного skin.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import {test,expect} from '@playwright/test';
import {TERM_COLUMNS,FORM_COLUMNS} from '../../src/core/glossary.js';
test('serving forms use the shared glossary snapshot and have their own tab',async({page})=>{
  const row=['28','софтгел','софтгель','softgel','софтгелі','софтгелів','софтгелу','софтгеля','софтгелей','софтгеля','softgels','serving.softgel','','','soft gels'];
  const snapshot={terms:[TERM_COLUMNS,['1','ingredient','кава','кофе','coffee']],servingForms:[FORM_COLUMNS,row]};
  let edited;
  await page.route('**/api/glossary',route=>{
    if(route.request().method()==='POST'){edited=route.request().postDataJSON();return route.fulfill({json:{snapshot:{...snapshot,servingForms:[FORM_COLUMNS,edited.data]}}});}
    return route.fulfill({json:snapshot});
  });
  await page.goto('/glossary');
  const tabs=page.getByRole('tablist',{name:'Глосарій'});
  await expect(tabs.getByRole('tab')).toHaveText(['Глосарій','Форми випуску','E-добавки']);
  await page.getByRole('tab',{name:'Форми випуску',exact:true}).click();
  const panel=page.locator('#pg-glossary-panel-serving-forms');
  await expect(panel.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('searchbox',{name:'Шукати форми випуску'}).fill('soft gels');
  await expect(panel.locator('tbody tr')).toHaveCount(1);
  await panel.getByRole('button',{name:'Редагувати: софтгел',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Редагувати «софтгел»'});
  await dialog.getByRole('button',{name:'Відмінювання',exact:true}).click();
  await expect(dialog.getByRole('group',{name:'Українська',exact:true})).toBeVisible();
  await expect(dialog.getByRole('group',{name:'Російська',exact:true})).toBeVisible();
  await expect(dialog.getByRole('group',{name:'Українська',exact:true}).getByRole('textbox')).toHaveCount(3);
  await expect(dialog.getByRole('group',{name:'Російська',exact:true}).getByRole('textbox')).toHaveCount(3);
  await expect(dialog.getByRole('textbox',{name:'Англійська — множина',exact:true})).toHaveValue('softgels');
  await expect(dialog.locator('.pg-section-navigator')).toHaveAttribute('aria-busy','false');
  await dialog.getByRole('button',{name:'Синоніми',exact:true}).click();
  await dialog.getByRole('textbox',{name:'Англійська',exact:true}).fill('soft gels; soft capsule');
  await dialog.getByRole('button',{name:'Зберегти',exact:true}).click();
  await expect.poll(()=>edited?.data?.[14]).toBe('soft gels; soft capsule');
  await expect(panel.locator('tbody')).toContainText('soft capsule');
});
