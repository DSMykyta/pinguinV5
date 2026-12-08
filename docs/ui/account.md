# Кабінет V6

Статус: OPEN до браузерного та live-приймання. Кнопка «Кабінет» у нижній зоні Sidebar безпосередньо під темою. Відкриває спільний Menu з ім’ям із підтвердженої сесії (display_name або username) над командами «Профіль» та «Вийти»; окремої кнопки виходу немає. Спільний IconButton (corner), Material Symbols Rounded person/logout, Menu, Dialog та Input; без нового CSS. В ізольованому UI-test Shell без сесії кнопка відсутня.

Пункт «Профіль» повторно виконує POST /api/auth з action verify через чинний same-origin transport; сервер перевіряє cookie/JWT та активний запис у приватній книзі [Users Database](https://docs.google.com/spreadsheets/d/1XE9C6eByiQOoJ_3WNewlMO4QjUpSR-eXI-M6eDn20ls/edit). Клієнт отримує тільки власний профіль, показує ім’я, логін, роль та ID. При 401 повертається до входу; при недоступності джерела повідомляє помилку. Ні password_hash, ні реєстр користувачів не передаються клієнту. Редагування профілю, зміна пароля і адміністрування через UI не входять до цього етапу; legacy мав окремі серверні операції, яких наразі немає у V6. Не додавати прямі Google-запити або public fallback.

## Створення користувача власником книги

1. Відкрити Users (не Roles) і додати рядок з унікальними числовим id та username (регістр логіна не розрізняється).
2. У локальному репозиторії після npm install виконати:
```bash
node --input-type=module -e "import bcrypt from 'bcryptjs'; import {randomBytes} from 'node:crypto'; const password=randomBytes(18).toString('base64url'); console.log('Password:',password); console.log('Hash:',bcrypt.hashSync(password,12));"
```
3. Перенести тільки Hash у password_hash. Password передати користувачеві приватно; не записувати у pasword, інші комірки, чат або репозиторій. Використовувати новий випадковий пароль для кожного користувача.
4. Заповнити за назвами заголовків (не переміщати і не перейменовувати їх):

| Ключ | Значення |
|---|---|
| id | Новий вільний числовий ID |
| username | Унікальний логін |
| password_hash | Bcrypt hash із термінала |
| role | viewer за замовчуванням; editor або admin лише за необхідності |
| created_at | Поточний час ISO 8601 |
| last_login | Порожньо |
| display_name | Ім’я |
| avatar | penguin |
| menu | FALSE |
| pasword | Не заповнювати |
| status | active |
| updated_at | Поточний час ISO 8601 |
| updated_by | ID або логін адміністратора |
| password_changed_at | Поточний час ISO 8601 |
| auth_version | 1 |

Зберегти рядок і виконати вхід у V6 новим користувачем. Сервер читає Users при вході та перевірці сесії. Для відключення встановити status=disabled, для анулювання всіх старих сесій після зміни пароля збільшити auth_version. Ролі з чинного Roles: admin, editor, viewer. Не надавати доступ до Google Sheet звичайному користувачеві; книга приватна. Не редагувати рядки приміток. Перевірити унікальність ID і логіна, адже дублі зупиняють читання Users. Сервісне середовище має використовувати чинний SPREADSHEET_ID_USERS і JWT_SECRET; значення секретів не копіювати в клієнт.
