// ホーム画面: 日付を選んで記録する。今月の目標もここで決める

const summary = document.getElementById('summary');
const homeList = document.getElementById('home-list');
const pastDate = document.getElementById('past-date');
const goalInput = document.getElementById('goal-input');

let justDone = ''; // 直前に「できた」を押した習慣（押した手ごたえを出すため）
let pickedDate = ''; // ホームで選んでいる過去の日。空なら今日（保存はしない）

// ホームの1件。行全体が大きなボタンで、選んでいる日の記録と取り消しをする
function createHomeItem(habit, date, todayDate) {
  const status = dateStatus(habit, date, todayDate);
  const done = status === 'done';
  const total = countTotal(habit);

  const item = document.createElement('li');
  const button = createButton('', 'habit-button', () => {
    justDone = done ? '' : habit.id;
    habit.doneDates = toggleDate(habit.doneDates, date);
    save();
    render();
    justDone = '';
  });
  button.disabled = status !== 'open' && status !== 'done';
  button.setAttribute('aria-pressed', String(done));
  if (habit.id === justDone) button.classList.add('pop');

  const info = createElement('span', 'info', '');
  info.append(
    createElement('span', 'name', habit.name),
    createElement('strong', 'total-days', done && date === todayDate ? `通算${total}日目！` : `通算${total}日`),
    createElement('small', '', streakText(habit, todayDate)),
  );
  const marks = { done: '✓ できた', open: 'タップ', rest: 'お休み', before: '追加前' };
  button.append(info, createElement('span', 'mark', marks[status]));
  item.append(button);
  return item;
}

// ホーム画面。日付を選ぶと、その日の記録を付けられる（最初は今日）
function renderHome(todayDate) {
  const oldest = habits.reduce((min, habit) => (habit.createdAt < min ? habit.createdAt : min), todayDate);
  if (pickedDate < oldest || pickedDate >= todayDate) pickedDate = '';
  const date = pickedDate || todayDate;

  document.getElementById('today-label').textContent = `${todayDate.slice(0, 4)}年${dateLabel(todayDate)}`;
  pastDate.min = oldest;
  pastDate.max = todayDate;
  // 入力の途中は書き換えない
  if (document.activeElement !== pastDate) pastDate.value = date;
  document.getElementById('back-today').hidden = date === todayDate;

  const label = date === todayDate ? '今日' : dateLabel(date);
  const { planned, done } = countToday(habits, date);
  if (habits.length === 0) {
    summary.textContent = '「タスク設定」で習慣を追加しましょう';
  } else if (planned === 0) {
    summary.textContent = `${label}はお休みです`;
  } else {
    summary.textContent = `${label}の達成 ${done} / ${planned}`;
  }

  // 輪を、できた割合だけ塗る
  const ring = document.getElementById('ring');
  const percent = planned === 0 ? 0 : Math.round((done / planned) * 100);
  ring.hidden = habits.length === 0;
  ring.style.setProperty('--percent', `${percent}%`);
  ring.classList.toggle('complete', percent === 100);
  document.getElementById('ring-text').textContent = planned === 0 ? '休' : `${percent}%`;

  homeList.replaceChildren(...habits.map((habit) => createHomeItem(habit, date, todayDate)));
}

// 目標までの進み具合を、バーの長さで表す
function setGoalBar(barId, fillId, goal, done) {
  document.getElementById(barId).hidden = goal === 0;
  document.getElementById(fillId).style.width = `${goal === 0 ? 0 : Math.min(done / goal, 1) * 100}%`;
}

// ホームの目標。残りの回数と、目標の入力欄（今月分）
function renderHomeGoal(date) {
  const goal = goalFor(goals, date.slice(0, 7));
  const done = summarizeMonth(habits, date).current.done;
  const empty = habits.length === 0;

  document.getElementById('goal-card').hidden = empty;
  document.getElementById('home-goal').textContent = empty ? '' : goalText(goal, done, true);
  setGoalBar('goal-bar', 'goal-fill', goal, done);

  const notes = [];
  if (!empty) {
    const { forecast, max } = forecastMonth(habits, date);
    if (forecast !== null) notes.push(`このペースなら月末は${forecast}回`);
    if (goal > max) notes.push(`今の曜日の設定では、最大${max}回です`);
  }
  document.getElementById('goal-forecast').textContent = notes.join('。');

  goalInput.value = goal === 0 ? '' : String(goal);
  goalInput.disabled = !canSave;
}

// ===== ホームの操作 =====

// 日付を選び直したら、その日の一覧に切り替える
pastDate.addEventListener('input', () => {
  const value = pastDate.value;
  // 範囲の外や入力の途中の値は使わない
  if (value < pastDate.min || value > pastDate.max) return;
  pickedDate = value === today() ? '' : value;
  renderHome(today());
});
pastDate.addEventListener('blur', () => renderHome(today()));
document.getElementById('back-today').addEventListener('click', () => {
  pickedDate = '';
  renderHome(today());
});

// 今月の目標を変えたら保存する
goalInput.addEventListener('change', () => {
  const value = Math.floor(Number(goalInput.value));
  // 空欄や0は「目標なし」。大きすぎる数は9999にする
  goals[today().slice(0, 7)] = value > 0 ? Math.min(value, 9999) : 0;
  goalsAreSample = false;
  save();
  render();
});
