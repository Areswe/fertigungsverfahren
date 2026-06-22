const state = {
  mode: 'cards',
  topic: 'Alle',
  current: null,
  exam: [],
  examIndex: 0,
  examScore: 0,
  progress: JSON.parse(localStorage.getItem('fvProgress') || '{}')
};

const app = document.getElementById('app');
const topicFilter = document.getElementById('topicFilter');
const progressPercent = document.getElementById('progressPercent');

function allItems() { return [...QUESTIONS, ...CALC_TASKS]; }
function byMode() {
  let items = [];
  if (state.mode === 'cards') items = QUESTIONS.filter(x => x.type === 'card');
  if (state.mode === 'quiz') items = QUESTIONS.filter(x => x.type === 'quiz');
  if (state.mode === 'parts') items = QUESTIONS.filter(x => x.type === 'part');
  if (state.mode === 'calc') items = CALC_TASKS;
  if (state.mode === 'exam') items = [...QUESTIONS.filter(x => ['quiz','part','card'].includes(x.type)), ...CALC_TASKS];
  if (state.topic !== 'Alle') items = items.filter(x => x.topic === state.topic);
  return items;
}
function pick(items) {
  const weighted = [];
  items.forEach(item => {
    const p = state.progress[item.id];
    const weight = !p ? 4 : p.bad > p.good ? 4 : p.good === 0 ? 3 : 1;
    for (let i=0;i<weight;i++) weighted.push(item);
  });
  return weighted[Math.floor(Math.random()*weighted.length)] || items[0];
}
function mark(id, ok) {
  state.progress[id] ||= {good:0,bad:0};
  ok ? state.progress[id].good++ : state.progress[id].bad++;
  localStorage.setItem('fvProgress', JSON.stringify(state.progress));
  updateProgress();
}
function updateProgress() {
  const ids = allItems().map(x => x.id);
  const learned = ids.filter(id => (state.progress[id]?.good || 0) > (state.progress[id]?.bad || 0)).length;
  progressPercent.textContent = Math.round((learned / ids.length) * 100) + '%';
}
function setupTopics() {
  const topics = ['Alle', ...new Set(allItems().map(x => x.topic))];
  topicFilter.innerHTML = topics.map(t => `<option>${t}</option>`).join('');
}
function meta(item) {
  return `<div class="meta"><span class="badge">${item.topic}</span><span class="badge">${item.type === 'card' ? 'Karteikarte' : item.type === 'quiz' ? 'Quiz' : item.type === 'part' ? 'Bauteil' : 'Rechnen'}</span></div>`;
}
function renderCard(item = pick(byMode())) {
  state.current = item;
  app.innerHTML = `${meta(item)}<h2 class="question">${item.q}</h2><button id="showAnswer" class="primary">Antwort anzeigen</button><div id="answerArea"></div>`;
  document.getElementById('showAnswer').onclick = () => {
    document.getElementById('answerArea').innerHTML = `<div class="answer-box">${item.a}</div><div class="actions"><button class="ok" id="good">Kann ich</button><button class="bad" id="bad">Nochmal lernen</button><button id="next">Nächste Frage</button></div>`;
    document.getElementById('good').onclick = () => { mark(item.id, true); render(); };
    document.getElementById('bad').onclick = () => { mark(item.id, false); render(); };
    document.getElementById('next').onclick = render;
  };
}
function renderQuiz(item = pick(byMode())) {
  state.current = item;
  app.innerHTML = `${meta(item)}<h2 class="question">${item.q}</h2><div class="options">${item.options.map((o,i)=>`<button class="option" data-i="${i}">${String.fromCharCode(65+i)}) ${o}</button>`).join('')}</div><div id="result"></div>`;
  document.querySelectorAll('.option').forEach(btn => btn.onclick = () => {
    const ok = Number(btn.dataset.i) === item.correct;
    mark(item.id, ok);
    document.getElementById('result').innerHTML = `<div class="result ${ok?'ok':'bad'}">${ok ? 'Richtig' : 'Falsch'} – ${item.explain}</div><div class="actions"><button id="next">Nächste Frage</button></div>`;
    document.getElementById('next').onclick = render;
  });
}
function renderPart(item = pick(byMode())) {
  state.current = item;
  const choices = ['Sandguss','Niederdruck-Kokillenguss','Warmkammer-Druckguss','Schleudergießen','Feingießen','Pulvermetallurgie','Vollformgießen','Stranggießen','Druckgießen','Liquid Forging'].sort(()=>Math.random()-0.5);
  app.innerHTML = `${meta(item)}<h2 class="question">${item.q}</h2><p>Welches Verfahren passt am besten?</p><div class="options">${choices.map(c=>`<button class="option" data-v="${c}">${c}</button>`).join('')}</div><div id="result"></div>`;
  document.querySelectorAll('.option').forEach(btn => btn.onclick = () => {
    const ok = btn.dataset.v === item.solution;
    mark(item.id, ok);
    document.getElementById('result').innerHTML = `<div class="result ${ok?'ok':'bad'}">${ok ? 'Richtig' : 'Nicht ganz'} – Lösung: ${item.solution}</div><div class="answer-box">${item.explain}</div><div class="actions"><button id="next">Nächstes Bauteil</button></div>`;
    document.getElementById('next').onclick = render;
  });
}
function renderCalc(item = pick(byMode())) {
  state.current = item;
  const task = item.make();
  const answer = task.overrideAnswer ?? task.answer;
  app.innerHTML = `${meta(item)}<h2 class="question">${item.title}</h2><p>${task.question}</p><input id="calcInput" class="answer-input" placeholder="Ergebnis" inputmode="decimal"><button id="check" class="primary">Prüfen</button><div id="result"></div>`;
  document.getElementById('check').onclick = () => {
    const val = Number(String(document.getElementById('calcInput').value).replace(',', '.'));
    const ok = Math.abs(val - answer) <= task.tolerance;
    mark(item.id, ok);
    document.getElementById('result').innerHTML = `<div class="result ${ok?'ok':'bad'}">${ok ? 'Richtig' : 'Falsch'} – korrekt: ${Number(answer.toFixed ? answer.toFixed(3) : answer)} ${task.unit}</div><div class="answer-box">${task.explain}</div><div class="actions"><button id="next">Nächste Rechnung</button></div>`;
    document.getElementById('next').onclick = render;
  };
}
function startExam() {
  const pool = byMode().sort(()=>Math.random()-0.5);
  state.exam = pool.slice(0, 20);
  state.examIndex = 0;
  state.examScore = 0;
  renderExamItem();
}
function renderExamItem() {
  if (state.examIndex >= state.exam.length) {
    app.innerHTML = `<h2 class="question">Prüfung beendet</h2><div class="answer-box">Ergebnis: ${state.examScore} von ${state.exam.length} Punkten</div><button class="primary" onclick="startExam()">Neue Prüfung starten</button>`;
    return;
  }
  const item = state.exam[state.examIndex];
  const oldMode = state.mode;
  app.insertAdjacentHTML('beforeend','');
  if (item.type === 'quiz') renderExamQuiz(item);
  else if (item.type === 'part') renderExamPart(item);
  else if (item.type === 'calc') renderExamCalc(item);
  else renderExamCard(item);
  state.mode = oldMode;
}
function examHeader(item) { return `<div class="meta"><span class="badge">Prüfung ${state.examIndex+1}/${state.exam.length}</span><span class="badge">${item.topic}</span></div>`; }
function nextExam(ok, id) { if (ok) state.examScore++; mark(id, ok); state.examIndex++; renderExamItem(); }
function renderExamQuiz(item) { app.innerHTML = `${examHeader(item)}<h2 class="question">${item.q}</h2><div class="options">${item.options.map((o,i)=>`<button class="option" data-i="${i}">${String.fromCharCode(65+i)}) ${o}</button>`).join('')}</div>`; document.querySelectorAll('.option').forEach(b=>b.onclick=()=>nextExam(Number(b.dataset.i)===item.correct,item.id)); }
function renderExamPart(item) { renderPart(item); }
function renderExamCalc(item) { renderCalc(item); }
function renderExamCard(item) { app.innerHTML = `${examHeader(item)}<h2 class="question">${item.q}</h2><button class="primary" id="showAnswer">Antwort anzeigen</button><div id="answerArea"></div>`; document.getElementById('showAnswer').onclick=()=>{document.getElementById('answerArea').innerHTML=`<div class="answer-box">${item.a}</div><div class="actions"><button class="ok" id="good">Gewusst</button><button class="bad" id="bad">Nicht gewusst</button></div>`;document.getElementById('good').onclick=()=>nextExam(true,item.id);document.getElementById('bad').onclick=()=>nextExam(false,item.id);}; }
function render() {
  const items = byMode();
  if (!items.length) { app.innerHTML = '<p>Keine Fragen für diese Auswahl vorhanden.</p>'; return; }
  if (state.mode === 'cards') renderCard();
  if (state.mode === 'quiz') renderQuiz();
  if (state.mode === 'parts') renderPart();
  if (state.mode === 'calc') renderCalc();
  if (state.mode === 'exam') app.innerHTML = `<h2 class="question">Prüfungsmodus</h2><p>20 zufällige Fragen aus Theorie, Bauteilen und Rechnen.</p><button class="primary" onclick="startExam()">Prüfung starten</button>`;
}

document.querySelectorAll('.toolbar button').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('.toolbar button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.mode = btn.dataset.mode;
  render();
});
topicFilter.onchange = () => { state.topic = topicFilter.value; render(); };
document.getElementById('resetProgress').onclick = () => { if(confirm('Fortschritt wirklich löschen?')) { state.progress = {}; localStorage.removeItem('fvProgress'); updateProgress(); render(); } };
setupTopics();
updateProgress();
render();
