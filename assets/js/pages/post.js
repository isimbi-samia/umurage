App.start(async user => {
  const id = param('id');
  Actions.back = () => { if (history.length > 1 && document.referrer.startsWith(location.origin)) history.back(); else location.href = 'index.html'; };
  document.addEventListener('postdeleted', () => { toast.later('Post deleted.'); location.replace('index.html'); });
  let drawn = false;

  async function load() {
    const [post, liked, saved] = await Promise.all([db.from('posts').select().eq('id', id).first(), db.from('likes').select('post_id').eq('post_id', id), db.from('saves').select('post_id').eq('post_id', id)]);
    if (!post) return null;
    const author = await db.from('public_profiles').select().eq('id', post.user_id).first();
    return { ...post, author: author || { id: post.user_id, username: null, avatar_url: null, verified: false }, liked_by_user: !!liked.length, saved_by_user: !!saved.length };
  }
  function draw(p) {
    if (!p) { show('#post', empty({ sign: 'search-x', title: 'This post is no longer here', text: 'It may have been deleted by the person who shared it.', action: html`<a class="btn" href="index.html">Back to the feed</a>` })); return; }
    if (drawn) { Posts.learn(p); Posts.paint(id); return; }   // only the numbers can have changed
    drawn = true; Posts.learn(p); if (p.title) document.title = p.title + ' · Umurage Hub';
    const a = p.author, { sound } = Posts.soundOf(p.tags);
    show('#post', html`<article class="card post" data-post="${p.id}">${Posts.head(p)}<h1 class="post-title">${p.title}</h1>${Posts.media(p, true)}
        <div class="post-body">${Posts.openFile(p, '')}${sound && html`<div class="note row wrap gap-3"><span class="grow"><b class="cut">${sound.title}</b><small class="cut">${sound.artist}</small></span><audio src="${safeUrl(sound.url)}" controls preload="none"></audio></div>`}${p.description && html`<p class="post-words">${p.description}</p>`}</div>${Posts.tags(p, 12)}${Posts.actions(p)}</article>
      ${user.id !== p.user_id && html`<section class="card pad row gap-4"><a href="${profileLink(a.id)}">${avatar(a, 'lg')}</a><div class="grow"><a class="row gap-1" href="${profileLink(a.id)}"><b>${nameOf(a)}</b>${badge(a)}</a>${a.bio && html`<p class="clamp-2 small muted">${a.bio}</p>`}<small>${plural(a.followers_count || 0, 'follower')}</small></div>${Follow.button(a.id)}</section>`}
      <section class="card pad"><h2 class="sub" data-talk-title>Comments</h2><div id="talk"></div></section>`);
    Posts.paint(id); Posts.talk('#talk', p);
  }
  const go = () => { if (!drawn) show('#post', waitingPosts(1)); return remembered('post:' + id, load, draw, e => show('#post', failed(e))); };
  Actions.retry = go;
  if (!id) { draw(null); return; }
  countView('post', id); await go();
});
