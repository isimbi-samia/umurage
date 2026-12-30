App.start(async user => {
  await App.refresh().catch(() => {}); user = App.user || user;   // the newest details, in case they were changed on another device
  const form = $('#profileForm'), e = form.elements; let photo = null, likes = Array.isArray(user.interests) ? [...user.interests] : [];
  for (const k of ['full_name', 'username', 'bio', 'location', 'phone_number']) e[k].value = user[k] || '';
  e.role.value = Lists.roles.some(r => r[0] === user.role) ? user.role : 'community_member';
  const face = () => { show('#face', photo ? html`<span class="avatar avatar-xxl"><img src="${URL.createObjectURL(photo)}" alt=""></span>` : avatar({ ...user, full_name: e.full_name.value || user.full_name }, 'xxl')); $('#photoWord').textContent = photo || user.avatar_url ? 'Change photo' : 'Add a photo'; };
  const chips = () => show('#interests', Lists.interests.map(i => html`<button type="button" class="chip" data-act="interest" data-name="${i}" aria-pressed="${likes.includes(i) ? 'true' : 'false'}">${i}</button>`));
  Actions.interest = b => { const n = b.dataset.name; likes = likes.includes(n) ? likes.filter(x => x !== n) : [...likes, n]; b.setAttribute('aria-pressed', likes.includes(n)); };
  Actions.choosePhoto = () => $('#photo').click();
  $('#photo').addEventListener('change', x => { const f = x.target.files[0]; if (!f) return; if (!f.type.startsWith('image/')) { toast.error('Choose a picture.'); return; } photo = f; face(); });
  e.username.addEventListener('input', () => { e.username.value = e.username.value.toLowerCase().replace(/\s+/g, '_'); });
  onSend(form, async f => {
    const v = { full_name: f.full_name, username: f.username, bio: f.bio, location: f.location, phone_number: f.phone_number, role: f.role, interests: likes }; if (photo) v.avatar_url = await uploadFile(photo);
    await App.saveProfile(v); toast.later('Your profile is saved.'); location.href = 'profile.html';
  }, 'Saving');
  face(); chips();
});
