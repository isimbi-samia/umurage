# Run Umurage Hub on XAMPP

You need XAMPP with PHP 8 or newer. Nothing else has to be installed to run the site: the pages are already built in `dist/`.

## First time

1. Unzip the `umurage` folder into `C:\xampp\htdocs\`, so that you have `C:\xampp\htdocs\umurage\index.php`.
2. Open the XAMPP Control Panel and start **Apache** and **MySQL**.
3. Open `http://localhost/phpmyadmin`, choose **Import**, pick `umurage\database\umurage.sql` and press **Import**. It creates the database `umurage` with its tables.
4. Open `http://localhost/umurage/` and create your account.
5. Make yourself an administrator: in phpMyAdmin open `umurage` > `profiles`, edit your row, set `is_admin` to `1` and save. Reload the site: **Review** appears in the menu.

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

Install Node 20 or newer, then in the `umurage` folder:

```
npm install
npm run dev      (opens on http://localhost:8080 and uses XAMPP for the data)
npm run build    (makes a new dist folder)
```

## Checks

`node tests/api.mjs http://localhost/umurage/ C:\xampp\apache\logs\error.log` tests accounts, privacy, counters, messages and more. It adds test people and posts, so run it only on a test database.
