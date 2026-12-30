# Run Umurage Hub on XAMPP

You need XAMPP with PHP 8 or newer. Nothing else has to be installed, and nothing has to be built: every page is a plain HTML file.

## First time

1. Unzip the `umurage` folder into `C:\xampp\htdocs\`, so that you have `C:\xampp\htdocs\umurage\index.html`. If an older `umurage` folder is there, rename that one first.
2. Open the XAMPP Control Panel and start **Apache** and **MySQL**.
3. Open `http://localhost/phpmyadmin` and make the database:
   - Press **New**, type the name `umurage`, choose `utf8mb4_unicode_ci`, and press **Create**.
   - With `umurage` open, choose **Import**, pick `umurage\database\umurage.sql`, and press **Import** at the bottom. 37 tables appear.
4. Open `http://localhost/umurage/` and create your account. Always open the site at that address: double-clicking a file shows the page without its server.
5. Make yourself an administrator: in phpMyAdmin open `umurage` > `profiles`, edit your row, set `is_admin` to `1` and save. Reload the site: **Review** appears in the menu.

**You already ran the earlier (React) version?** Skip step 3, because it uses the same database. Copy your old `uploads` folder, and `.env` if you made one, into the new `umurage` folder.

Optional: import `database/starter-content.sql` for five map places and four AI guide records from the first version. The places wait on the Review page until you approve them. Check their facts first.

## Settings

A fresh XAMPP needs no settings. To change any, save a copy of `.env.example` as `.env` in the same folder and fill it in. Never share `.env` or put it in Git.

| To have | Fill in |
| --- | --- |
| A MySQL password | `DB_USER`, `DB_PASS` |
| Password reset codes by email | `SMTP_USER`, `SMTP_PASS` (a Gmail App Password) |
| Written AI answers and transcripts | `GEMINI_API_KEY` |

Without email, a reset code is written to `C:\xampp\apache\logs\error.log` (search for `[local only]`). That happens only on your own computer.

**Larger files:** in `C:\xampp\php\php.ini` raise `upload_max_filesize` and `post_max_size` (for example `200M` and `210M`), then restart Apache. The upload page shows the current limit.

## Everyday things in phpMyAdmin

- **Courses:** add a row to `courses`, then its lessons to `course_lessons` with the same `course_id`. Leave `id` empty.
- **Library books:** `library_items`.
- **Music for stories:** `cultural_music`. Set `permission_status` to `AVAILABLE_TO_USE` only for songs you may use.
- **AI guide records:** `cultural_knowledge`. Only rows marked `verified` are used.

## Changing the pages

Open a file in any editor, save it, and refresh the browser.

| To change | Open |
| --- | --- |
| What a page says and how it is laid out | its own file, such as `library.html` or `cultural-map.html` |
| What a page does | the script with the same name in `assets/js/pages/` |
| Colours, letters, buttons, cards, light and dark | `assets/css/main.css` (the colours are at the top) |
| The look of one page | the file with its name in `assets/css/pages/` |
| The menu and the bar at the top | `assets/js/shell.js` |
| Lists such as subjects, provinces and kinds | `assets/js/lists.js` |
| Translations | `assets/js/lang.js`: the English words, then Kinyarwanda, French and Swahili |
| Pictures and icons | `assets/img/` |

**A new page:** copy a small one such as `notifications.html`, give it a new name, change what is between `<main>` and `</main>`, and add it to the list at the top of `assets/js/shell.js`.

**Words in a page** marked `data-i18n` are translated when the same English words are in `lang.js`. When you change the English in a page, change it there too.

**Putting something people typed on a page:** write it with the `html` helper, as the other scripts do: html`<b>${name}</b>`. It keeps what people type from running as code.

## Checks

`node tests/api.mjs http://localhost/umurage/ C:\xampp\apache\logs\error.log` tests accounts, privacy, counters, messages and more. It needs Node, and it adds test people and posts, so run it only on a test database.
