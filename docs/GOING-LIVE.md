# Going live, and moving the data from Supabase

Nothing here has been done yet. The live site and its Supabase project were not touched.

## Before you merge into master

The new version needs a host with **PHP 8 and MySQL**. Vercel does not run PHP or MySQL. If Vercel publishes `master` by itself, merging now would replace the live site with pages that have no server behind them. So first:

1. Get a PHP and MySQL host, with https (recording from the microphone only works on https).
2. Upload everything except `node_modules`, `src`, `supabase`, `tests` and `.git`. Import `database/umurage.sql` in the host's phpMyAdmin.
3. Create `.env` there with the host's database details, `APP_ENV=production`, and the email settings.
4. Try it on its own address, then move the domain, and only then merge.

## Moving people and posts

1. Export each table from Supabase as CSV, and download the storage buckets.
2. Convert them in a **copy** of the new database first: the ids stay the same, dates become Rwandan time, file addresses become `uploads/...`.
3. Passwords: Supabase stores bcrypt hashes, which PHP can check. They can move only from a full database export (`auth.users`). Otherwise people set a new one with "Forgot your password?".
4. Count the rows on both sides, sign in as a few people, then switch.
5. Keep the Supabase project for a month, then close it.

This handles other people's private data, so it should be done by someone you trust, with the export files deleted afterwards.

## To fix on the live version now

- **Notification keys:** a private key for push notifications was written in `scripts/push-server.js` and `.cjs`, and stays in the repository's history. Make a new pair and retire the old one. The new version doesn't use push.
- **Password reset and access rules:** the weaknesses found in the first version stay there for as long as it is online.

## Still to be written by you

- Terms and a privacy policy. The sign-up page asks people to accept them, but no such pages exist.
- A check of the Kinyarwanda, Swahili and French words by someone who speaks them well. Many longer sentences are only in English.
