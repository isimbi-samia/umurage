App.start(() => {
  const add = html`<a class="btn" href="upload.html?type=story">${icon('plus')} Add a story</a>`; let groups = [];
  function draw(list) {
    groups = Stories.group(list);
    show('#list', !groups.length ? empty({ sign: 'clapperboard', title: 'No stories right now', text: 'Share a photo or a short video from your day.', action: add }) : html`<div class="story-grid">${groups.map((g, i) => {
      const s = g.stories[g.stories.length - 1], { text } = Posts.captionOf(s.caption), src = safeUrl(s.media_url);
      return html`<button type="button" class="story-card" data-act="view" data-i="${i}">${s.type === 'video' ? html`<video src="${src}#t=0.5" preload="metadata" muted playsinline></video>` : s.type === 'audio' ? html`<span class="viewer-sound">${icon('music', 'i-44')}</span>` : html`<img src="${src}" alt="" loading="lazy">`}<span class="story-fade"></span><span class="ring ${g.seen ? 'seen' : ''}">${avatar(g.author, 'sm')}</span>${s.type === 'video' && icon('play', 'fill story-play')}
        <span class="story-words"><b class="cut">${nameOf(g.author)}</b>${text && html`<span class="clamp-2">${text}</span>`}<small>${plural(g.stories.length, 'story', 'stories')} · ${timeAgo(s.created_at)}</small></span></button>`; })}</div>`);
  }
  const load = () => { if (!groups.length) show('#list', html`<div class="story-grid" aria-busy="true">${times(6, bone('story-bone'))}</div>`); return remembered('stories', Stories.load, draw, e => show('#list', failed(e))); };
  Actions.retry = load; Actions.view = b => Stories.view(groups, +b.dataset.i, load);
  load();
});
