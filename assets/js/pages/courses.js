App.start(user => {
  const LEVEL = { beginner: 'For beginners', intermediate: 'Intermediate', advanced: 'Advanced' }, id = param('id');
  const bar = v => html`<span class="bar" role="progressbar" aria-label="Progress" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Number(v)}%"></i></span>`;
  const mineOf = async () => Object.fromEntries((await db.from('enrollments').select('course_id,progress').eq('user_id', user.id)).map(e => [e.course_id, e.progress]));

  if (!id) {
    $('#listView').hidden = false; let data = null;
    function list() {
      if (param('view') === 'quiz') { $('#list').className = ''; Quiz.start('#list'); return; } $('#list').onclick = null; if (!data) { show('#list', waitingCards(3)); return; }
      show('#list', !data.courses.length ? empty({ sign: 'graduation-cap', title: 'No courses yet', text: 'The quiz is open meanwhile.', action: html`<a class="btn" href="courses.html?view=quiz">Take the quiz</a>` }) : html`<div class="grid-3">${data.courses.map(c => { const p = data.mine[c.id]; return html`<a class="card lift course" href="courses.html?id=${c.id}"><span class="course-pic">${safeUrl(c.thumbnail_url) ? picture(c.thumbnail_url) : html`<span class="weave-fill">${icon('graduation-cap', 'i-34')}</span>`}</span><span class="course-text"><h2>${c.title}</h2>${c.description && html`<p class="clamp-2 small muted">${c.description}</p>`}<span class="facts"><span>${plural(c.lessons_count, 'lesson')}</span>${c.duration && html`<span>${icon('clock', 'i-12')} ${c.duration}</span>`}<span>${icon('users', 'i-12')} ${plural(c.enrolled_count, 'learner')}</span>${c.instructor_name && html`<span>${icon('user-round', 'i-12')} ${c.instructor_name}</span>`}</span><span class="course-foot">${p !== undefined ? html`${bar(p)}<small class="gold">${p === 100 ? 'Finished' : p + '% done'}</small>` : html`<b class="gold small">See the course</b>`}</span></span></a>`; })}</div>`);
    }
    tabs('#show', param('view') === 'quiz' ? 'quiz' : 'courses', v => { setParams({ view: v === 'quiz' ? 'quiz' : '' }); list(); });
    const load = () => { list(); return remembered('courses', async () => { const [courses, mine] = await Promise.all([db.from('courses').select().order('created_at'), mineOf()]); return { courses, mine }; }, d => { data = d; if (param('view') !== 'quiz') list(); }, e => { if (param('view') !== 'quiz') show('#list', failed(e)); }); };
    Actions.retry = load; load(); return;
  }

  /* ── One course ── */
  $('#courseView').hidden = false; let c = null, lessons = [], progress, at = null;
  async function load() {
    if (!c) { show('#course', waitingPosts(1)); show('#lessons', ''); }
    await remembered('course:' + id, async () => { const [course, l, mine] = await Promise.all([db.from('courses').select().eq('id', id).first(), db.from('course_lessons').select().eq('course_id', id).order('lesson_order'), mineOf()]); return { course, lessons: l, progress: mine[id] }; }, d => { c = d.course; lessons = d.lessons; progress = d.progress; draw(); }, e => show('#course', failed(e)));
  }
  function draw() {
    if (!c) { show('#course', empty({ sign: 'search-x', title: 'This course is no longer here', action: html`<a class="btn" href="courses.html">All courses</a>` })); return; }
    document.title = c.title + ' · Umurage Hub'; const joined = progress !== undefined, n = lessons.length, done = Math.round(((progress || 0) / 100) * n), now = at === null ? Math.min(done, Math.max(0, n - 1)) : at, l = lessons[now];
    show('#course', html`<section class="card course-top">${safeUrl(c.thumbnail_url) && picture(c.thumbnail_url, '', 'course-cover', true)}<div class="pad grow"><h1>${c.title}</h1>${c.description && html`<p class="small muted">${c.description}</p>`}<p class="facts"><span>${LEVEL[c.level] || c.level}</span><span>${plural(c.lessons_count, 'lesson')}</span>${c.duration && html`<span>${c.duration}</span>`}${c.instructor_name && html`<span>By ${c.instructor_name}</span>`}</p>
      <div class="mt-4">${joined ? html`${bar(progress)}<div class="row between small muted mt-2"><span>${progress === 100 ? 'Finished' : progress + '% done'}</span><button type="button" class="link-quiet" data-act="leave">Leave the course</button></div>` : html`<button type="button" class="btn" data-act="join" ${n ? '' : new Html('disabled')}>Start the course</button>`}</div></div></section>`);
    show('#lessons', !n ? empty({ sign: 'graduation-cap', title: 'The lessons aren\'t ready yet' }) : html`<div class="lessons"><ol class="card pad-2">${lessons.map((x, i) => html`<li><button type="button" class="lesson-row ${joined && i === now ? 'on' : ''}" data-act="lesson" data-i="${i}" ${joined ? '' : new Html('disabled')} ${joined && i === now ? new Html('aria-current="true"') : ''}><span class="lesson-n ${i < done ? 'done' : ''}">${i < done ? icon('check', 'i-14') : i + 1}</span><span class="grow">${x.title}</span>${x.duration && html`<small>${x.duration}</small>`}</button></li>`)}</ol>
      ${joined && l && html`<article class="card pad lesson" id="lesson"><p class="tiny subtle">Lesson ${now + 1} of ${n}</p><h2>${l.title}</h2>${safeUrl(l.media_url) && (l.media_type === 'video' ? html`<video src="${safeUrl(l.media_url)}" controls></video>` : l.media_type === 'audio' ? html`<audio src="${safeUrl(l.media_url)}" controls></audio>` : picture(l.media_url, '', 'round-2 mt-4'))}<p class="lesson-words">${l.content}</p>
        <div class="row between"><button type="button" class="btn btn-quiet" data-act="lesson" data-i="${now - 1}" ${now ? '' : new Html('disabled')}>${icon('arrow-left')} Before</button>${now < done && now + 1 < n ? html`<button type="button" class="btn btn-line" data-act="lesson" data-i="${now + 1}">Next ${icon('arrow-right')}</button>` : now < done ? html`<span class="gold small row gap-1">${icon('check')} All done</span>` : html`<button type="button" class="btn" data-act="finish" data-i="${now}">${now + 1 < n ? html`Done, next lesson ${icon('arrow-right')}` : html`Finish the course ${icon('check')}`}</button>`}</div></article>`}</div>`);
  }
  async function set(p) {
    if (p === null) await db.from('enrollments').delete().eq('course_id', id).eq('user_id', user.id);
    else if (progress !== undefined) await db.from('enrollments').update({ progress: p }).eq('course_id', id).eq('user_id', user.id);
    else await db.from('enrollments').insert({ course_id: id, progress: p });
    progress = p === null ? undefined : p; if (p === null) at = null; Store.drop('course');
  }
  Object.assign(Actions, {
    retry: load, lesson: b => { at = Number(b.dataset.i); draw(); },
    join: async b => { const done = busy(b); try { await set(0); draw(); } catch (e) { done(); throw e; } },
    finish: async b => { const done = busy(b), i = Number(b.dataset.i), n = lessons.length, had = Math.round(((progress || 0) / 100) * n); try { await set(Math.round((Math.max(had, i + 1) / n) * 100)); } catch (e) { done(); throw e; } if (i + 1 < n) at = i + 1; draw(); if (progress === 100) toast.ok('You finished the course. Urakoze!'); if (i + 1 < n) $('#lesson').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    leave: () => askFirst({ title: 'Leave this course?', text: 'Your progress in it is lost.', yes: 'Leave', run: async () => { await set(null); draw(); } }),
  });
  load();
});
