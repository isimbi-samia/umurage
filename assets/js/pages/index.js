App.start(user => {
  const TABS = ['foryou', 'following', 'recent', 'popular'];
  const now = () => (TABS.includes(param('tab')) ? param('tab') : 'foryou');
  let feed = null, since = Live.now ? Live.now.posts_at : undefined;

  function open(tab) {
    if (feed) feed.stop();
    feed = Posts.list('#feed', { tab }, { empty: tab === 'following'
      ? empty({ sign: 'compass', title: html`<span data-i18n>No posts from accounts you follow</span>`, text: 'Follow a few people and their posts will show here.', action: html`<a class="btn" href="index.html?tab=popular">See popular posts</a>` })
      : empty({ sign: 'compass', title: html`<span data-i18n>No posts yet</span>`, text: 'Share a photo, a proverb or a memory to start the collection.', action: html`<a class="btn" href="upload.html">Share the first one</a>` }) });
  }
  show('#myFace', avatar(user));
  Stories.row('#stories');
  tabs('#feedTabs', now(), v => { setParams({ tab: v === 'foryou' ? '' : v }); open(v); });
  open(now());

  /* Someone shared something while this page was open */
  document.addEventListener('live', e => {
    const at = e.detail.now.posts_at;
    if (since === undefined) since = at;
    $('#newPosts').hidden = !(at && at !== since && (!since || at > since));
  });
  $('#newPosts').addEventListener('click', () => { since = Live.now.posts_at; $('#newPosts').hidden = true; Store.drop('feed:'); open(now()); scrollTo({ top: 0, behavior: 'smooth' }); });
});
