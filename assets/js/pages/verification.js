App.start(user => {
  const form = $('#askForm'), e = form.elements; e.full_name.value = nameOf(user); e.biography.value = user.bio || '';
  const showForm = () => { show('#state', ''); form.hidden = false; };
  function draw(last) {
    form.hidden = true;
    if (App.user.verified) show('#state', empty({ sign: 'badge-check', title: 'You\'re verified', text: App.user.verified_type }));
    else if (last && last.status === 'pending') show('#state', empty({ sign: 'clock', title: 'Your request is being checked', text: `Sent as ${last.category}, ${timeAgo(last.created_at).toLowerCase()}. You'll get a notification when it's decided.` }));
    else if (last && last.status === 'rejected') show('#state', empty({ sign: 'circle-x', title: 'Your last request wasn\'t approved', text: last.review_notes || 'You can send a new one with more about your work.', action: html`<button type="button" class="btn" data-act="again">Try again</button>` }));
    else showForm();
  }
  const load = async () => { show('#state', waitingPosts(1)); try { draw(await db.from('verification_applications').select().order('created_at', { ascending: false }).first()); } catch (x) { show('#state', failed(x)); } };
  Actions.retry = load; Actions.again = showForm; needs(form, [], () => !!$('input[name="category"]:checked', form));
  onSend(form, async f => { const { links, ...v } = f; await db.from('verification_applications').insert({ ...v, evidence_links: links.split(/\s+/).filter(Boolean).slice(0, 10) }); await load(); scrollTo(0, 0); }, 'Sending');
  load();
});
