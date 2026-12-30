<?php
/**
 * Umurage Hub: which tables and columns the app may read or change, and whose rows.
 *
 * This replaces Supabase's row level security. The browser can only ask for what is listed here:
 *   cols    every column that may be read, with its type
 *   from    the real table, when the name the app uses is a safer view of it
 *   read    which rows a person may see      (SQL condition on t, with its values)
 *   insert  columns that may be sent when adding a row     (absent: adding is refused)
 *   update  columns that may be changed                    (absent: changing is refused)
 *   change  which rows a person may change or delete       (absent: their own, t.user_id = me)
 *   delete  true when rows may be deleted
 *   before / after   checks, counters and notifications
 * Anything not listed (users, sessions, password_resets, auth_throttle...) can't be reached at all.
 */
require_once __DIR__ . '/http.php';

const PUBLIC_POST = "(t.published = 1 OR t.user_id = ?)";

function tables(): array {
    static $T = null;
    if ($T !== null) return $T;
    $me = currentUser(); $id = $me['id'] ?? ''; $admin = !empty($me['is_admin']);
    $all  = ['1=1', []];
    $none = ['1=0', []];
    $mine = ['t.user_id = ?', [$id]];
    $S = 's'; $I = 'i'; $B = 'b'; $J = 'j'; $D = 'd'; $T8 = 'date'; $F = 'f';
    $inMyChats = ['t.conversation_id IN (SELECT conversation_id FROM conversation_members WHERE user_id = ?)', [$id]];

    return $T = [
    // ── People ──
    'profiles' => [   // the owner's own row only; everyone else reads public_profiles
        'cols' => ['id'=>$S,'username'=>$S,'full_name'=>$S,'email'=>$S,'phone_number'=>$S,'avatar_url'=>$S,'cover_image_url'=>$S,'bio'=>$S,'location'=>$S,'interests'=>$J,'role'=>$S,
            'verified'=>$B,'verified_type'=>$S,'is_admin'=>$B,'followers_count'=>$I,'following_count'=>$I,'posts_count'=>$I,'settings'=>$J,'show_activity'=>$B,'created_at'=>$D],
        'read' => ['t.id = ?', [$id]], 'change' => ['t.id = ?', [$id]],
        // Never is_admin, verified or the counters: those are set by an administrator or by the server.
        'update' => ['username','full_name','phone_number','avatar_url','cover_image_url','bio','location','interests','role','settings','show_activity'],
        'before' => function (string $op, array &$v) use ($id) {
            if (isset($v['username'])) {
                $v['username'] = mb_strtolower(ltrim(text($v['username']), '@'));
                if ($p = usernameProblem($v['username'])) fail($p, 400, 'bad_username');
                if (q('SELECT 1 FROM profiles WHERE username = ? AND id <> ?', [$v['username'], $id])->fetchColumn()) fail('That username is already taken.', 409, 'username_taken');
            }
            if (isset($v['role']) && !in_array($v['role'], ROLES, true)) unset($v['role']);
            if (array_key_exists('full_name', $v) && text($v['full_name']) === '') fail('Please enter your name.');
            if (array_key_exists('phone_number', $v)) {
                $raw = text($v['phone_number']); $key = $raw === '' ? null : phoneKey($raw);
                if ($raw !== '' && !$key) fail('That phone number doesn\'t look right.');
                if ($key && q('SELECT 1 FROM users WHERE phone_login = ? AND id <> ?', [$key, $id])->fetchColumn()) fail('That phone number can\'t be used here.', 409);
                q('UPDATE users SET phone_login = ? WHERE id = ?', [$key, $id]);
                $v['phone_number'] = $raw === '' ? null : $raw;
            }
        }],
    'public_profiles' => [
        'from' => 'profiles',
        'cols' => ['id'=>$S,'username'=>$S,'full_name'=>$S,'avatar_url'=>$S,'cover_image_url'=>$S,'bio'=>$S,'location'=>$S,'interests'=>$J,'role'=>$S,'verified'=>$B,'verified_type'=>$S,
            'followers_count'=>$I,'following_count'=>$I,'posts_count'=>$I,'created_at'=>$D,
            'last_seen_at'=>$D],
        'expr' => ['last_seen_at' => 'IF(t.show_activity = 1, t.last_seen_at, NULL)'],
        'read' => $all],
    'follows' => [
        'cols' => ['id'=>$S,'follower_id'=>$S,'following_id'=>$S,'created_at'=>$D],
        'read' => $all, 'insert' => ['following_id'], 'owner' => 'follower_id', 'change' => ['t.follower_id = ?', [$id]], 'delete' => true,
        'before' => function (string $op, array &$v) use ($id) { if (($v['following_id'] ?? '') === $id) fail('You can\'t follow yourself.'); },
        'after' => function (string $op, array $rows) use ($me) {
            foreach ($rows as $r) {
                q('UPDATE profiles SET followers_count = (SELECT COUNT(*) FROM follows WHERE following_id = profiles.id), updated_at = updated_at WHERE id = ?', [$r['following_id']]);
                q('UPDATE profiles SET following_count = (SELECT COUNT(*) FROM follows WHERE follower_id = profiles.id), updated_at = updated_at WHERE id = ?', [$r['follower_id']]);
                if ($op === 'insert') notify($r['following_id'], 'follow', "{$me['full_name']} started following you", ['actor_id' => $me['id']]);
            }
        }],

    // ── Posts ──
    'posts' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'type'=>$S,'title'=>$S,'description'=>$S,'thumbnail_url'=>$S,'media_url'=>$S,'duration'=>$S,'category'=>$S,'region'=>$S,'location'=>$S,'tags'=>$J,
            'views'=>$I,'views_count'=>$I,'likes_count'=>$I,'comments_count'=>$I,'shares_count'=>$I,'published'=>$B,'created_at'=>$D,'updated_at'=>$D],
        'expr' => ['views' => 't.views_count'],
        'read' => [PUBLIC_POST, [$id]],
        'insert' => ['type','title','description','thumbnail_url','media_url','duration','category','region','location','tags','published'],
        'update' => ['title','description','thumbnail_url','category','region','location','tags','published'],
        'change' => $admin ? $all : $mine, 'delete' => true,
        'before' => function (string $op, array &$v) {
            if (isset($v['type']) && !in_array($v['type'], ['video','article','audio','book','image','story','document'], true)) fail('That kind of post isn\'t supported.');
            if ($op === 'insert' && text($v['title'] ?? '') === '' && text($v['description'] ?? '') === '' && empty($v['media_url'])) fail('Add a title, some words or a file first.');
        },
        'after' => function (string $op, array $rows) use ($me) {
            foreach ($rows as $r) {
                q('UPDATE profiles SET posts_count = (SELECT COUNT(*) FROM posts WHERE user_id = profiles.id AND published = 1), updated_at = updated_at WHERE id = ?', [$r['user_id']]);
                if ($op === 'insert' && $r['published']) {
                    foreach (q('SELECT follower_id FROM follows WHERE following_id = ? LIMIT 500', [$r['user_id']])->fetchAll(PDO::FETCH_COLUMN) as $f)
                        notify($f, 'post', "{$me['full_name']} shared " . ($r['title'] !== '' ? "\"{$r['title']}\"" : 'something new'), ['actor_id' => $me['id'], 'post_id' => $r['id']]);
                }
            }
        }],
    'likes' => postAction('likes', $id, function (string $op, array $rows) use ($me) {
        foreach ($rows as $r) {
            q('UPDATE posts SET likes_count = (SELECT COUNT(*) FROM likes WHERE post_id = posts.id), updated_at = updated_at WHERE id = ?', [$r['post_id']]);
            if ($op === 'insert' && ($p = postRow($r['post_id']))) notify($p['user_id'], 'like', "{$me['full_name']} liked " . postName($p), ['actor_id' => $me['id'], 'post_id' => $p['id']]);
        }
    }),
    'saves' => postAction('saves', $id, null),
    'comments' => [
        'cols' => ['id'=>$S,'post_id'=>$S,'user_id'=>$S,'content'=>$S,'created_at'=>$D],
        'read' => ['t.post_id IN (SELECT t2.id FROM posts t2 WHERE t2.published = 1 OR t2.user_id = ?)', [$id]],
        'insert' => ['post_id','content'], 'update' => ['content'], 'delete' => true,
        // You can remove your own comments, and any comment under your own post.
        'change' => $admin ? $all : ['t.user_id = ?', [$id]],
        'deletable' => $admin ? $all : ['(t.user_id = ? OR t.post_id IN (SELECT t2.id FROM posts t2 WHERE t2.user_id = ?))', [$id, $id]],
        'before' => function (string $op, array &$v) use ($id) {
            if (array_key_exists('content', $v) || $op === 'insert') { $v['content'] = text($v['content'] ?? '', 4000); if ($v['content'] === '') fail('Write something first.'); }
            if ($op === 'insert') canSeePost($v['post_id'] ?? '', $id);
        },
        'after' => function (string $op, array $rows) use ($me) {
            foreach ($rows as $r) {
                q('UPDATE posts SET comments_count = (SELECT COUNT(*) FROM comments WHERE post_id = posts.id), updated_at = updated_at WHERE id = ?', [$r['post_id']]);
                if ($op === 'insert' && ($p = postRow($r['post_id']))) notify($p['user_id'], 'comment', "{$me['full_name']} commented on " . postName($p), ['actor_id' => $me['id'], 'post_id' => $p['id']]);
            }
        }],
    'stories' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'media_url'=>$S,'type'=>$S,'caption'=>$S,'views'=>$I,'created_at'=>$D,'expires_at'=>$D],
        'read' => ['(t.expires_at > NOW() OR t.user_id = ?)', [$id]],
        'insert' => ['media_url','type','caption'], 'change' => $admin ? $all : $mine, 'delete' => true,
        'before' => function (string $op, array &$v) {
            if (empty($v['media_url'])) fail('Choose a picture, video or sound first.');
            $v['expires_at'] = date('Y-m-d H:i:s', time() + 86400);   // always 24 hours, whatever the browser says
        }],

    // ── Messages (sending and starting a chat have their own endpoints) ──
    'messages' => [
        'cols' => ['id'=>$S,'conversation_id'=>$S,'sender_id'=>$S,'content'=>$S,'media_url'=>$S,'read'=>$B,'edited_at'=>$D,'created_at'=>$D],
        'read' => $inMyChats, 'update' => ['content'], 'change' => ['t.sender_id = ?', [$id]], 'delete' => true,
        'before' => function (string $op, array &$v) { $v['content'] = text($v['content'] ?? '', 4000); if ($v['content'] === '') fail('A message can\'t be empty.'); $v['edited_at'] = date('Y-m-d H:i:s'); }],
    'notifications' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'actor_id'=>$S,'type'=>$S,'title'=>$S,'message'=>$S,'post_id'=>$S,'topic_id'=>$S,'reference_id'=>$S,'read'=>$B,'created_at'=>$D],
        'read' => $mine, 'update' => ['read'], 'delete' => true],

    // ── Discussions ──
    'discussion_topics' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'title'=>$S,'body'=>$S,'category'=>$S,'pinned'=>$B,'votes'=>$I,'replies_count'=>$I,'views_count'=>$I,'created_at'=>$D,'updated_at'=>$D],
        'read' => $all, 'insert' => ['title','body','category'], 'update' => $admin ? ['title','body','category','pinned'] : ['title','body','category'],
        'change' => $admin ? $all : $mine, 'delete' => true,
        'before' => function (string $op, array &$v) { if ($op === 'insert' && (text($v['title'] ?? '') === '' || text($v['body'] ?? '') === '')) fail('Give your topic a title and a few words.'); }],
    'discussion_replies' => [
        'cols' => ['id'=>$S,'topic_id'=>$S,'user_id'=>$S,'content'=>$S,'votes'=>$I,'created_at'=>$D,'updated_at'=>$D],
        'read' => $all, 'insert' => ['topic_id','content'], 'update' => ['content'], 'change' => $admin ? $all : $mine, 'delete' => true,
        'before' => function (string $op, array &$v) { $v['content'] = text($v['content'] ?? '', 6000); if ($v['content'] === '') fail('Write a reply first.'); },
        'after' => function (string $op, array $rows) use ($me) {
            foreach ($rows as $r) {
                q('UPDATE discussion_topics SET replies_count = (SELECT COUNT(*) FROM discussion_replies WHERE topic_id = discussion_topics.id), updated_at = updated_at WHERE id = ?', [$r['topic_id']]);
                if ($op !== 'insert') continue;
                $t = q('SELECT user_id, title FROM discussion_topics WHERE id = ?', [$r['topic_id']])->fetch();
                if ($t) notify($t['user_id'], 'reply', "{$me['full_name']} replied to \"{$t['title']}\"", ['actor_id' => $me['id'], 'topic_id' => $r['topic_id']]);
            }
        }],
    'discussion_votes' => ['cols' => ['id'=>$S,'user_id'=>$S,'topic_id'=>$S,'reply_id'=>$S,'vote_type'=>$S,'created_at'=>$D], 'read' => $mine],   // voting: api/discussions.php
    'discussion_saves' => ['cols' => ['id'=>$S,'user_id'=>$S,'topic_id'=>$S,'created_at'=>$D], 'read' => $mine, 'insert' => ['topic_id'], 'delete' => true],

    // ── Heritage ──
    'heritage_recordings' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'title'=>$S,'description'=>$S,'audio_url'=>$S,'duration'=>$S,'storyteller_name'=>$S,'elder_name'=>$S,'elder_age'=>$I,'region'=>$S,'language'=>$S,
            'category'=>$S,'media_type'=>$S,'tags'=>$J,'transcript'=>$S,'ai_translation'=>$S,'visibility'=>$S,'verified'=>$B,'created_at'=>$D],
        'read' => ["(t.visibility = 'public' OR t.user_id = ?)", [$id]],
        'insert' => ['title','description','audio_url','duration','storyteller_name','elder_name','elder_age','region','language','category','media_type','tags','transcript','ai_translation','visibility'],
        'update' => ['title','description','storyteller_name','elder_name','elder_age','region','language','category','tags','transcript','ai_translation','visibility'],
        'change' => $admin ? $all : $mine, 'delete' => true,
        'before' => function (string $op, array &$v) { if ($op === 'insert' && text($v['title'] ?? '') === '') fail('Give the recording a title.'); }],
    'heritage_saves' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'item_type'=>$S,'item_id'=>$S,'item_data'=>$J,'created_at'=>$D],
        'read' => $mine, 'insert' => ['item_type','item_id','item_data'], 'update' => ['item_data'], 'delete' => true],
    'library_items' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'title'=>$S,'description'=>$S,'category'=>$S,'type'=>$S,'media_type'=>$S,'media_url'=>$S,'file_url'=>$S,'thumbnail_url'=>$S,'author'=>$S,
            'year_created'=>$I,'views_count'=>$I,'verified'=>$B,'created_at'=>$D],
        'read' => $all, 'insert' => ['title','description','category','type','media_type','media_url','file_url','thumbnail_url','author','year_created'],
        'update' => ['title','description','category','thumbnail_url','author','year_created'], 'change' => $admin ? $all : $mine, 'delete' => true],
    'cultural_music' => ['cols' => ['id'=>$S,'title'=>$S,'artist'=>$S,'category'=>$S,'description'=>$S,'duration'=>$S,'audio_url'=>$S,'cover_url'=>$S,'permission_status'=>$S,'license'=>$S,
            'source_name'=>$S,'is_active'=>$B,'created_at'=>$D], 'read' => ['t.is_active = 1', []]],
    'cultural_knowledge' => ['cols' => ['id'=>$S,'title'=>$S,'category'=>$S,'language'=>$S,'topic'=>$S,'content'=>$S,'summary'=>$S,'source_name'=>$S,'source_url'=>$S,'created_at'=>$D],
        'read' => ["t.verification_status = 'verified'", []]],
    // The map: only verified and published places are public. People follow their own suggestions in cultural_places.
    'public_cultural_places' => ['from' => 'cultural_places',
        'cols' => ['id'=>$S,'name'=>$S,'kinyarwanda_name'=>$S,'alternative_names'=>$J,'category'=>$S,'description'=>$S,'historical_context'=>$S,'latitude'=>$F,'longitude'=>$F,'province'=>$S,'district'=>$S,
            'sector'=>$S,'cell'=>$S,'image_url'=>$S,'verified_at'=>$D,'created_at'=>$D],
        'read' => ["(t.verification_status = 'verified' AND t.is_published = 1)", []]],
    'public_cultural_place_sources' => ['from' => 'cultural_place_sources',
        'cols' => ['id'=>$S,'place_id'=>$S,'source_title'=>$S,'source_organization'=>$S,'source_url'=>$S,'source_type'=>$S,'notes'=>$S],
        'read' => ["t.place_id IN (SELECT id FROM cultural_places WHERE verification_status = 'verified' AND is_published = 1)", []]],
    'cultural_places' => [
        'cols' => ['id'=>$S,'name'=>$S,'kinyarwanda_name'=>$S,'category'=>$S,'description'=>$S,'latitude'=>$F,'longitude'=>$F,'province'=>$S,'district'=>$S,'verification_status'=>$S,'review_notes'=>$S,'created_at'=>$D],
        'read' => ['t.created_by = ?', [$id]], 'owner' => 'created_by'],   // suggesting a place: api/places.php

    // ── Events ──
    'cultural_events' => [
        'cols' => ['id'=>$S,'creator_id'=>$S,'user_id'=>$S,'title'=>$S,'description'=>$S,'event_date'=>$T8,'start_date'=>$D,'end_date'=>$D,'location'=>$S,'event_type'=>$S,'category'=>$S,'image_url'=>$S,
            'rsvp_count'=>$I,'attendees_count'=>$I,'verified'=>$B,'created_at'=>$D],
        'read' => $all, 'insert' => ['title','description','start_date','end_date','location','event_type','category','image_url'],
        'update' => ['title','description','start_date','end_date','location','event_type','category','image_url'],
        'owner' => 'creator_id', 'change' => $admin ? $all : ['t.creator_id = ?', [$id]], 'delete' => true,
        'before' => function (string $op, array &$v) use ($id) {
            if ($op === 'insert') {
                if (text($v['title'] ?? '') === '') fail('Give the event a name.');
                if (empty($v['start_date'])) fail('Choose the day and time of the event.');
                $v['user_id'] = $id;
            }
            if (!empty($v['start_date'])) $v['event_date'] = date('Y-m-d', strtotime((string) $v['start_date']));
        }],
    'event_registrations' => [
        'cols' => ['id'=>$S,'event_id'=>$S,'user_id'=>$S,'status'=>$S,'created_at'=>$D,'updated_at'=>$D],
        'read' => ['(t.user_id = ? OR t.event_id IN (SELECT id FROM cultural_events WHERE creator_id = ?))', [$id, $id]],
        'insert' => ['event_id','status'], 'update' => ['status'], 'delete' => true, 'unique' => ['event_id','user_id'],
        'before' => function (string $op, array &$v) { if (!in_array($v['status'] ?? 'attending', ['attending','interested','going'], true)) $v['status'] = 'attending'; },
        'after' => function (string $op, array $rows) use ($me) {
            foreach ($rows as $r) {
                q("UPDATE cultural_events SET rsvp_count = (SELECT COUNT(*) FROM event_registrations WHERE event_id = cultural_events.id),
                    attendees_count = (SELECT COUNT(*) FROM event_registrations WHERE event_id = cultural_events.id AND status IN ('attending','going')), updated_at = updated_at WHERE id = ?", [$r['event_id']]);
                if ($op === 'insert' && ($e = q('SELECT creator_id, title FROM cultural_events WHERE id = ?', [$r['event_id']])->fetch()))
                    notify($e['creator_id'], 'event', "{$me['full_name']} is " . ($r['status'] === 'interested' ? 'interested in' : 'coming to') . " \"{$e['title']}\"", ['actor_id' => $me['id'], 'reference_id' => $r['event_id']]);
            }
        }],

    // ── Courses ──
    'courses' => ['cols' => ['id'=>$S,'title'=>$S,'description'=>$S,'category'=>$S,'level'=>$S,'duration'=>$S,'instructor_name'=>$S,'thumbnail_url'=>$S,'created_at'=>$D,'lessons_count'=>$I,'enrolled_count'=>$I],
        'expr' => ['lessons_count' => '(SELECT COUNT(*) FROM course_lessons cl WHERE cl.course_id = t.id)', 'enrolled_count' => '(SELECT COUNT(*) FROM enrollments en WHERE en.course_id = t.id)'],
        'read' => ['t.is_published = 1', []]],
    'course_lessons' => ['cols' => ['id'=>$S,'course_id'=>$S,'lesson_order'=>$I,'title'=>$S,'content'=>$S,'media_url'=>$S,'media_type'=>$S,'duration'=>$S],
        'read' => ['t.course_id IN (SELECT id FROM courses WHERE is_published = 1)', []]],
    'enrollments' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'course_id'=>$S,'progress'=>$I,'enrolled_at'=>$D,'updated_at'=>$D],
        'read' => $mine, 'insert' => ['course_id','progress'], 'update' => ['progress'], 'delete' => true, 'unique' => ['user_id','course_id'],
        'before' => function (string $op, array &$v) { if (isset($v['progress'])) $v['progress'] = max(0, min(100, (int) $v['progress'])); }],

    // ── Marketplace (ordering and order status: api/market.php) ──
    'sellers' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'business_name'=>$S,'phone'=>$S,'email'=>$S,'district'=>$S,'city'=>$S,'description'=>$S,'payout_info'=>$S,'status'=>$S,'created_at'=>$D],
        'read' => $mine, 'insert' => ['business_name','phone','email','district','city','description','payout_info'],   // status starts as pending; only an administrator approves
        'update' => ['phone','email','district','city','description','payout_info'],
        'before' => function (string $op, array &$v) { if ($op === 'insert' && (text($v['business_name'] ?? '') === '' || text($v['phone'] ?? '') === '')) fail('Enter your business name and phone number.'); }],
    'public_sellers' => ['from' => 'sellers', 'cols' => ['user_id'=>$S,'business_name'=>$S,'district'=>$S,'city'=>$S,'description'=>$S], 'read' => ["t.status = 'approved'", []]],
    'marketplace_products' => [
        'cols' => ['id'=>$S,'seller_id'=>$S,'title'=>$S,'name'=>$S,'description'=>$S,'category'=>$S,'price'=>$F,'currency'=>$S,'stock_count'=>$I,'image_url'=>$S,'location'=>$S,'is_featured'=>$B,
            'rating'=>$F,'review_count'=>$I,'available'=>$B,'verified'=>$B,'created_at'=>$D],
        'read' => ["((t.available = 1 AND t.seller_id IN (SELECT user_id FROM sellers WHERE status = 'approved')) OR t.seller_id = ?)", [$id]],
        'insert' => ['title','name','description','category','price','currency','stock_count','image_url','location'],
        'update' => ['title','name','description','category','price','stock_count','image_url','location','available'],
        'owner' => 'seller_id', 'change' => $admin ? $all : ['t.seller_id = ?', [$id]], 'delete' => true,
        'before' => function (string $op, array &$v) use ($id) {
            if ($op === 'insert') {
                if (!q("SELECT 1 FROM sellers WHERE user_id = ? AND status = 'approved'", [$id])->fetchColumn()) fail('Your seller account has to be approved before you can add products.', 403, 'not_seller');
                if (text($v['title'] ?? '') === '') fail('Give the product a name.');
            }
            if (isset($v['price']) && (!is_numeric($v['price']) || $v['price'] < 0)) fail('Enter a price of 0 or more.');
            if (isset($v['stock_count'])) $v['stock_count'] = max(0, (int) $v['stock_count']);
        }],

    'verification_applications' => [
        'cols' => ['id'=>$S,'user_id'=>$S,'full_name'=>$S,'category'=>$S,'biography'=>$S,'evidence_description'=>$S,'evidence_links'=>$J,'awards'=>$S,'published_works'=>$S,'certificates'=>$S,
            'status'=>$S,'review_notes'=>$S,'created_at'=>$D],
        'read' => $mine, 'insert' => ['full_name','category','biography','evidence_description','evidence_links','awards','published_works','certificates'],
        'before' => function (string $op, array &$v) use ($id) {
            if (q("SELECT 1 FROM verification_applications WHERE user_id = ? AND status = 'pending'", [$id])->fetchColumn()) fail('Your last request is still being reviewed.');
        }],
    ];
}

// ── Helpers for the rules above ──────────────────────────────────────

function postAction(string $table, string $id, ?callable $after): array {
    return ['cols' => ['id'=>'s','post_id'=>'s','user_id'=>'s','created_at'=>'d'], 'read' => ['t.user_id = ?', [$id]], 'insert' => ['post_id'], 'delete' => true, 'unique' => ['post_id','user_id'],
        'before' => function (string $op, array &$v) use ($id) { canSeePost($v['post_id'] ?? '', $id); }] + ($after ? ['after' => $after] : []);
}
function postRow(string $id): ?array { return q('SELECT id, user_id, title, type FROM posts WHERE id = ?', [$id])->fetch() ?: null; }
function postName(array $p): string { return $p['title'] !== '' ? "\"{$p['title']}\"" : 'your post'; }
function canSeePost($postId, string $me): void {
    if (!is_string($postId) || !q('SELECT 1 FROM posts t WHERE t.id = ? AND ' . PUBLIC_POST, [$postId, $me])->fetchColumn()) fail('That post is no longer there.', 404, 'not_found');
}

/** Turn a database row into what the app expects: real numbers, true/false, lists, and dates with their time zone. */
function castRow(string $table, array $row): array {
    $types = tables()[$table]['cols'];
    $out = [];
    foreach ($row as $k => $v) {
        $t = $types[$k] ?? null;
        if ($t === null) continue;   // never send a column that isn't listed
        if ($v === null) $out[$k] = $t === 'j' ? null : null;
        elseif ($t === 'i') $out[$k] = (int) $v;
        elseif ($t === 'f') $out[$k] = (float) $v;
        elseif ($t === 'b') $out[$k] = (bool) $v;
        elseif ($t === 'j') $out[$k] = json_decode((string) $v, true);
        elseif ($t === 'd') $out[$k] = isoDate((string) $v);
        else $out[$k] = (string) $v;
    }
    return $out;
}
function isoDate(string $v): string { return str_replace(' ', 'T', $v) . APP_TZ_OFFSET; }

/** The other way round: a value from the browser, ready for the database. */
function toDb(string $type, $v) {
    if ($v === null) return null;
    switch ($type) {
        case 'b': return $v ? 1 : 0;
        case 'i': return is_numeric($v) ? (int) $v : null;
        case 'f': return is_numeric($v) ? (string) $v : null;
        case 'j': return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        case 'date': $t = is_string($v) ? strtotime($v) : false; if ($t === false) fail('That date doesn\'t look right.'); return date('Y-m-d', $t);
        case 'd':
            if ($v === '') return null;
            if (!is_string($v)) fail('That date doesn\'t look right.');
            try { $d = new DateTime($v); } catch (Exception $e) { fail('That date doesn\'t look right.'); }
            return $d->setTimezone(new DateTimeZone('Africa/Kigali'))->format('Y-m-d H:i:s.v');
        default:
            if (!is_scalar($v)) fail('Some of the information isn\'t in the right format.');
            return (string) $v;
    }
}

/** Addresses saved in posts and profiles must be web addresses or files uploaded here, never javascript: or similar. */
function safeUrl(?string $u): ?string {
    if ($u === null || $u === '') return null;
    if (preg_match('#^https?://[^\s"\'<>]+$#i', $u) || preg_match('#^uploads/[A-Za-z0-9_\-./]+$#', $u) && strpos($u, '..') === false) return $u;
    fail('That link can\'t be used here.');
}
