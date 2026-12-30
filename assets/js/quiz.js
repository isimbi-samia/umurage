/* Umurage Hub: the culture quiz.
   The right answer is always written first; the page shuffles them. Have someone who knows the subject check new questions. */
const QUESTIONS = [
  { q: 'Which celebration gives thanks for the harvest?', answers: ['Umuganura', 'Kwita Izina', 'Gusaba', 'Umuganda'], why: 'Umuganura is the harvest festival, now celebrated in August.' },
  { q: 'What are the long-horned cattle of the royal court called?', answers: ['Inyambo', 'Friesian', 'Imigongo', 'Intore'], why: 'Inyambo were trained to walk in royal parades. You can still see them at the King\'s Palace in Nyanza.' },
  { q: 'In which district is the King\'s Palace Museum?', answers: ['Nyanza', 'Musanze', 'Rubavu', 'Rwamagana'], why: 'Nyanza, in the Southern Province, was the seat of the royal court.' },
  { q: 'Which art uses cow dung and natural colours to make raised patterns?', answers: ['Imigongo', 'Agaseke', 'Inanga', 'Amasunzu'], why: 'Imigongo comes from the Gisaka region in the east.' },
  { q: 'What is the traditional crested hairstyle called?', answers: ['Amasunzu', 'Ikondera', 'Agaseke', 'Umuduri'], why: 'Amasunzu was cut and shaped in many different ways.' },
  { q: 'Who were the Abiru?', answers: ['Keepers of the court\'s rituals', 'Traders', 'Potters', 'Archers'], why: 'The Abiru kept the ritual knowledge of the royal court.' },
  { q: 'Which string instrument goes with sung stories?', answers: ['Inanga', 'Ingoma', 'Ikondera', 'Ikinyuguri'], why: 'The inanga is a trough zither, played while telling a story.' },
  { q: 'What is the woven basket with a pointed lid called?', answers: ['Agaseke', 'Imigongo', 'Icumu', 'Ingabo'], why: 'Agaseke is often given as a gift and has become a sign of peace.' },
  { q: 'What are the dancers with long grass headdresses and spears called?', answers: ['Intore', 'Abiru', 'Inyambo', 'Ubudehe'], why: 'Intore means "the chosen ones". Their dance grew out of the training of young warriors.' },
  { q: 'Which traditional drink is made from sorghum?', answers: ['Ikigage', 'Urwagwa', 'Ubuki', 'Amata'], why: 'Ikigage is sorghum beer. Urwagwa is made from bananas.' },
  { q: 'What happens at Kwita Izina?', answers: ['Baby gorillas are named', 'The harvest is shared', 'Families agree on a wedding', 'Neighbours clean their street'], why: 'Kwita Izina follows the old custom of naming a new baby.' },
  { q: 'At which ceremony does a family ask for a bride?', answers: ['Gusaba', 'Umuganura', 'Umuganda', 'Itorero'], why: 'Gusaba is the asking. Gukwa, the giving of the dowry, goes with it.' },
  { q: 'Which instrument is a horn?', answers: ['Ikondera', 'Inanga', 'Umuduri', 'Ingoma'], why: 'Amakondera, the horns, were played together with the drums at court.' },
  { q: 'What takes place on the last Saturday of each month?', answers: ['Umuganda', 'Umuganura', 'Kwibuka', 'Kwita Izina'], why: 'Umuganda is community work that neighbours do together.' },
  { q: 'Which town has the Ethnographic Museum?', answers: ['Huye', 'Kigali', 'Musanze', 'Karongi'], why: 'It is in Huye, in the Southern Province.' },
];

const Quiz = (() => {
  const mix = l => l.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  function start(where) {
    let set, at, score, pick;
    const deal = () => { set = mix(QUESTIONS).slice(0, 8).map(q => ({ ...q, right: q.answers[0], shown: mix(q.answers) })); at = 0; score = 0; pick = null; draw(); };
    function draw() {
      const q = set[at];
      if (!q) { show(where, html`<div class="card quiz-end">${icon('trophy', 'i-44 gold')}<p class="quiz-score">${score} out of ${set.length}</p><p class="small muted">${score === set.length ? 'Every one right. Urakoze cyane!' : score > set.length / 2 ? 'Well done.' : 'Now you know a few more. Try again?'}</p><button type="button" class="btn" data-q="again">${icon('rotate-ccw')} Play again</button></div>`); return; }
      show(where, html`<div class="card quiz"><div class="row gap-3 tiny muted"><span>${at + 1} of ${set.length}</span><span class="bar grow"><i style="width:${((at + (pick ? 1 : 0)) / set.length) * 100}%"></i></span><span>${score} right</span></div>
        <h2>${q.q}</h2><div class="stack-2">${q.shown.map((a, i) => html`<button type="button" class="answer ${!pick ? '' : a === q.right ? 'right' : a === pick ? 'wrong' : 'other'}" data-i="${i}" ${pick ? new Html('disabled') : ''}><span>${a}</span>${pick && a === q.right && icon('check')}${pick === a && a !== q.right && icon('x')}</button>`)}</div>
        <div aria-live="polite">${pick && html`<div class="row between wrap mt-4"><p class="small muted grow">${q.why}</p><button type="button" class="btn" data-q="next">${at + 1 < set.length ? 'Next' : 'See your score'}</button></div>`}</div></div>`);
      const n = $('[data-q="next"]', $(where)); if (n) n.focus();
    }
    $(where).onclick = e => {
      const a = e.target.closest('.answer'), b = e.target.closest('[data-q]');
      if (a && !pick) { pick = set[at].shown[+a.dataset.i]; if (pick === set[at].right) score++; draw(); }
      else if (b) { if (b.dataset.q === 'again') deal(); else { pick = null; at++; draw(); } }
    };
    deal();
  }
  return { start };
})();
