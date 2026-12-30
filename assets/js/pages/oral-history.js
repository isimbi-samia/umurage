/* Voices to listen to. The Heritage Archive holds these and the written ones. */
App.start(() => {
  let all = [], find = '';
  const add = html`<button type="button" class="btn" data-act="record">${icon('mic')} Record a story</button>`;
  function draw() {
    const l = all.filter(r => !find || [r.title, r.description, r.elder_name, r.storyteller_name, r.region, r.category, r.transcript].some(v => v && v.toLowerCase().includes(find)));
    $('#findBox').hidden = all.length < 4;
    if (l.length) showList('#list', l, Recordings.card);
    else show('#list', all.length ? empty({ sign: 'search-x', title: 'Nothing matches', action: html`<button type="button" class="btn btn-line" data-act="all">Show all</button>` }) : empty({ sign: 'mic', title: 'No recordings yet', text: 'Ask an elder for a story and record it with your phone. It takes a minute to add.', action: add }));
  }
  const load = () => { if (!all.length) show('#list', waitingPosts(3)); return remembered('recordings:all', () => Recordings.load(), l => { all = l.filter(r => r.audio_url); draw(); }, e => show('#list', failed(e))); };
  const box = searchBox('#find', v => { find = v.toLowerCase(); draw(); }, 120);
  Object.assign(Actions, { retry: load, all: () => { box.set(''); find = ''; draw(); }, record: () => { setParams({ record: '1' }); Recordings.keep('record', () => setParams({ record: '' })); } });
  document.addEventListener('recordings', load);
  load(); if (param('record')) Actions.record();
});
