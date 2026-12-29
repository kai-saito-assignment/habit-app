// 画面の操作と、保存・読み込みを行うファイル

const STORAGE_KEY = 'habit-app';
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 画面では月曜日から並べる

const message = document.getElementById('message');
const summary = document.getElementById('summary');
const homeList = document.getElementById('home-list');
const pastDate = document.getElementById('past-date');
const manageList = document.getElementById('manage-list');
const form = document.getElementById('add-form');
const input = document.getElementById('habit-name');
const addWeekdays = document.getElementById('add-weekdays');
const tableWrap = document.getElementById('table-wrap');

let habits = [];
let goals = {}; // 月ごとの目標回数（例: { '2026-12': 60 }）
let goalsAreSample = false; // サンプルの目標なら、サンプルと一緒に削除する
const goalInput = document.getElementById('goal-input');
let canSave = true; // 保存データが読めないときは false にして、上書きを防ぐ
let shownDate = ''; // いま画面に表示している日付
let justDone = ''; // 直前に「できた」を押した習慣（押した手ごたえを出すため）
let pickedDate = ''; // ホームで選んでいる過去の日。空なら今日（保存はしない）
let selectedMonth = null; // 分析画面で選んだ月。null は今月

const monthSelect = document.getElementById('month-select');

function today() {
  return formatDate(new Date());
}

// 保存データの形を確かめる（memo と schedules は、古いデータには無い）
function isHabit(item) {
  return item !== null
    && typeof item === 'object'
    && typeof item.id === 'string'
    && typeof item.name === 'string'
    && typeof item.createdAt === 'string'
    && Array.isArray(item.doneDates)
    && (item.memo === undefined || typeof item.memo === 'string')
    && (item.schedules === undefined || (Array.isArray(item.schedules)
      && item.schedules.every((s) => s && typeof s.from === 'string' && Array.isArray(s.days))));
}

function load() {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    const data = text === null ? { habits: [] } : JSON.parse(text);
    if (!Array.isArray(data.habits) || !data.habits.every(isHabit)) {
      throw new Error('保存データの形が違います');
    }
    habits = data.habits;
    goals = data.goals && typeof data.goals === 'object' ? data.goals : {};
    goalsAreSample = data.goalsAreSample === true;
    canSave = true;
    message.textContent = '';
    // 保存がまだ無い（初めて開いた）ときだけ、サンプルを入れる。
    // 削除した後は空の一覧が保存されるので、サンプルは戻らない
    if (text === null) {
      habits = createSampleHabits(today());
      save();
    } else {
      const upgraded = upgradeSamples(habits, today());
      if (upgraded.some((habit, i) => habit !== habits[i])) {
        habits = upgraded;
        save();
      }
    }
    // サンプルを表示していて目標がまだ無ければ、サンプルの目標を入れる
    if ((text === null || data.goals === undefined) && habits.some((habit) => habit.isSample)) {
      goals = createSampleGoals(today());
      goalsAreSample = true;
      save();
    }
  } catch (error) {
    habits = [];
    goals = {};
    canSave = false;
    message.textContent = '保存データを読み込めませんでした。データを守るため、追加はできません。';
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ habits, goals, goalsAreSample }));
    message.textContent = '';
  } catch (error) {
    message.textContent = '保存できませんでした。ページを閉じると記録が消える可能性があります。';
  }
}

// 要素を作る。文字は textContent で入れるので、タグとして動かない
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createButton(text, className, onClick) {
  const button = createElement('button', className, text);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

// 曜日のチェックボックスを container に並べる
function fillWeekdays(container, checkedDays) {
  const labels = WEEKDAY_ORDER.map((day) => {
    const label = createElement('label', 'weekday', '');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = String(day);
    box.checked = checkedDays.includes(day);
    label.append(box, createElement('span', '', WEEKDAY_NAMES[day]));
    return label;
  });
  container.replaceChildren(...labels);
}

function checkedWeekdays(container) {
  return [...container.querySelectorAll('input:checked')].map((box) => Number(box.value));
}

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

// 例: 12月29日（火）
function dateLabel(date) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}月${day}日（${WEEKDAY_NAMES[weekdayOf(date)]}）`;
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
    summary.textContent = '「習慣リスト」で習慣を追加しましょう';
  } else if (planned === 0) {
    summary.textContent = `${label}はお休みです`;
  } else {
    summary.textContent = `${label}の達成 ${done} / ${planned}`;
  }

  homeList.replaceChildren(...habits.map((habit) => createHomeItem(habit, date, todayDate)));
}

// 「習慣リスト」の1件。曜日・メモ・削除を設定する
function createManageItem(habit) {
  const item = document.createElement('li');
  const name = createElement('span', 'name', habit.name);

  const deleteButton = createButton('削除', 'delete-button', () => {
    const ok = confirm(`「${habit.name}」を削除しますか？\nこの習慣の記録も集計から消えます。`);
    if (!ok) return;
    habits = habits.filter((other) => other.id !== habit.id);
    save();
    render();
  });

  const weekdays = createElement('div', 'weekdays', '');
  weekdays.setAttribute('role', 'group');
  weekdays.setAttribute('aria-label', 'やる曜日');
  const latest = habit.schedules ? habit.schedules[habit.schedules.length - 1].days : ALL_WEEKDAYS;
  fillWeekdays(weekdays, latest);
  weekdays.addEventListener('change', () => {
    const days = checkedWeekdays(weekdays);
    if (days.length === 0) {
      alert('曜日は1つ以上選んでください。');
    } else {
      habit.schedules = changeWeekdays(habit, days, today());
      save();
    }
    render();
  });

  const memo = document.createElement('textarea');
  memo.className = 'memo';
  memo.rows = 2;
  memo.maxLength = 200;
  memo.placeholder = 'メモ';
  memo.setAttribute('aria-label', 'メモ');
  memo.value = habit.memo || '';
  // 入力のたびに保存する。画面は描き直さない（入力中の位置がずれないように）
  memo.addEventListener('input', () => {
    habit.memo = memo.value;
    save();
  });

  item.append(name, deleteButton, weekdays, memo);
  return item;
}

function createKpiCard(title, value, unit, previous) {
  const card = createElement('div', 'kpi', '');
  card.append(
    createElement('span', '', title),
    createElement('strong', '', `${value}${unit}`),
    createElement('small', '', compareText(value, previous)),
  );
  return card;
}

function createStatItem(habit) {
  const item = document.createElement('li');
  const name = createElement('span', 'name', habit.name);
  const count = createElement('span', 'stat-line', `設定 ${habit.planned}日 ／ 達成 ${habit.done}日`);

  const [year, month, day] = habit.createdAt.split('-').map(Number);
  const weekdays = WEEKDAY_ORDER.filter((d) => habit.weekdays.includes(d)).map((d) => WEEKDAY_NAMES[d]);
  const setting = createElement(
    'small', 'stat-line', `開始日 ${year}/${month}/${day}　曜日 ${weekdays.join('・')}`,
  );

  // 棒グラフ: 外側の枠の中で、達成した割合だけ内側を塗る
  const bar = createElement('div', 'bar', '');
  bar.setAttribute('aria-hidden', 'true'); // 同じ内容は上の文字で読める
  const fill = createElement('div', 'bar-fill', '');
  fill.style.width = `${habit.planned === 0 ? 0 : (habit.done / habit.planned) * 100}%`;
  bar.append(fill);

  item.append(name, count, bar, setting);
  return item;
}

// 表計算ソフトのような表。縦が習慣、横が日付と曜日
function createMonthTable(date, month) {
  const dates = datesOfMonthUntil(endOfMonth(`${month}-01`));
  const table = document.createElement('table');
  const cellClass = (day) => (day === date ? 'today' : '');
  const markClass = { '〇': 'done', '✕': 'missed', 'ー': 'rest', '': 'blank' };

  const head = table.createTHead().insertRow();
  head.append(createElement('th', '', '習慣'));
  dates.forEach((day) => {
    const th = createElement('th', cellClass(day), '');
    th.append(
      createElement('span', '', String(Number(day.slice(8)))),
      createElement('small', '', WEEKDAY_NAMES[weekdayOf(day)]),
    );
    head.append(th);
  });

  const body = table.createTBody();
  habits.forEach((habit) => {
    const row = body.insertRow();
    const nameCell = createElement('th', '', '');
    const label = createElement('span', 'table-name', habit.name);
    label.title = habit.name; // 長くて省略されたときは、ここで全体を見られる
    nameCell.append(label);
    row.append(nameCell);
    dates.forEach((day) => {
      const mark = cellMark(habit, day, date);
      row.append(createElement('td', `${markClass[mark]} ${cellClass(day)}`, mark));
    });
  });

  // いちばん下の行: その日の全体のできぐあいを、色の濃さで表す
  const total = body.insertRow();
  total.className = 'total';
  total.append(createElement('th', '', '1日の合計'));
  dates.forEach((day) => {
    const level = dayLevel(habits, day, date);
    const text = level === null ? '' : String(countToday(habits, day).done);
    total.append(createElement('td', `${level === null ? 'blank' : `level-${level}`} ${cellClass(day)}`, text));
  });
  return table;
}

// 表の「今日」の列が見えるように、横の位置を合わせる
function scrollToToday() {
  const cell = tableWrap.querySelector('th.today');
  if (cell) tableWrap.scrollLeft = cell.offsetLeft + cell.offsetWidth - tableWrap.clientWidth;
}

// 月のカレンダー。できた数が多い日ほど色が濃い
function createCalendar(month, date) {
  const dates = datesOfMonthUntil(endOfMonth(`${month}-01`));
  const cells = [1, 2, 3, 4, 5, 6, 0].map((day) => createElement('span', 'week-name', WEEKDAY_NAMES[day]));

  // 1日が月曜日の列から何マス右かを、空のマスで埋める
  const blanks = (weekdayOf(dates[0]) + 6) % 7;
  for (let i = 0; i < blanks; i += 1) cells.push(createElement('span', '', ''));

  dates.forEach((day) => {
    const level = dayLevel(habits, day, date);
    const color = level === null ? 'level-none' : `level-${level}`;
    const cell = createElement('span', `day ${color}${day === date ? ' is-today' : ''}`, String(Number(day.slice(8))));
    if (level !== null) {
      const { planned, done } = countToday(habits, day);
      cell.title = `${planned}件中 ${done}件できた`;
      cell.setAttribute('aria-label', `${Number(day.slice(8))}日 ${cell.title}`);
    }
    cells.push(cell);
  });
  return cells;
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

// 分析画面の目標は、結果を見るだけ
function renderMonthGoal(date, month, done) {
  const goal = goalFor(goals, month);
  document.getElementById('month-goal').textContent = goalText(goal, done, month === date.slice(0, 7));
  setGoalBar('month-goal-bar', 'month-goal-fill', goal, done);
}

function renderMonthOptions(months, month) {
  monthSelect.replaceChildren(...months.map((value) => {
    const [year, number] = value.split('-').map(Number);
    const option = createElement('option', '', `${year}年${number}月`);
    option.value = value;
    return option;
  }));
  monthSelect.value = month;
}

function renderAnalysis(date) {
  const months = listMonths(habits, date);
  if (!months.includes(selectedMonth)) selectedMonth = null;
  const shownMonth = selectedMonth || date.slice(0, 7);
  renderMonthOptions(months, shownMonth);

  const { year, month, current, previous, previousEnd, perHabit } = summarizeMonth(habits, date, shownMonth);
  document.getElementById('month-word').textContent =
    monthMessage(current.done, month, shownMonth === date.slice(0, 7));
  renderMonthGoal(date, shownMonth, current.done);
  document.getElementById('calendar').replaceChildren(...createCalendar(shownMonth, date));
  document.getElementById('month-title').textContent = `${year}年${month}月のまとめ`;

  const [, previousMonth, previousDayNumber] = previousEnd.split('-').map(Number);
  document.getElementById('compare-note').textContent =
    `前月比は ${previousMonth}/1〜${previousMonth}/${previousDayNumber} との比較です`;

  document.getElementById('kpis').replaceChildren(
    createKpiCard('設定した件数', current.planned, '件', previous.planned),
    createKpiCard('達成した件数', current.done, '件', previous.done),
    createKpiCard('全部できた日', current.perfectDays, '日', previous.perfectDays),
  );

  const empty = perHabit.length === 0;
  document.getElementById('stats-empty').hidden = !empty;
  document.getElementById('details').hidden = empty;
  document.getElementById('table-details').hidden = empty;
  tableWrap.replaceChildren(createMonthTable(date, shownMonth));
  tableWrap.scrollLeft = 0;
  document.getElementById('stats-list').replaceChildren(...perHabit.map(createStatItem));
  scrollToToday();
}

function render() {
  shownDate = today();

  renderHome(shownDate);
  renderHomeGoal(shownDate);
  manageList.replaceChildren(...habits.map(createManageItem));
  input.disabled = !canSave;
  document.getElementById('sample-notice').hidden = !habits.some((habit) => habit.isSample);
  renderAnalysis(shownDate);
}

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

form.addEventListener('submit', (event) => {
  event.preventDefault(); // ページの再読み込みを止める
  const name = input.value.trim();
  const days = checkedWeekdays(addWeekdays);
  if (name === '' || !canSave) return;
  if (days.length === 0) {
    alert('曜日は1つ以上選んでください。');
    return;
  }

  habits.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name,
    memo: '',
    createdAt: today(),
    schedules: [{ from: today(), days }],
    doneDates: [],
  });
  input.value = '';
  fillWeekdays(addWeekdays, ALL_WEEKDAYS);
  save();
  render();
});

document.getElementById('delete-samples').addEventListener('click', () => {
  const ok = confirm('サンプルの習慣をすべて削除しますか？\nサンプルの記録も集計から消えます。自分で追加した習慣は残ります。');
  if (!ok) return;
  habits = removeSampleHabits(habits);
  if (goalsAreSample) {
    goals = {};
    goalsAreSample = false;
  }
  save();
  render();
});

goalInput.addEventListener('change', () => {
  const value = Math.floor(Number(goalInput.value));
  // 空欄や0は「目標なし」。大きすぎる数は9999にする
  goals[today().slice(0, 7)] = value > 0 ? Math.min(value, 9999) : 0;
  goalsAreSample = false;
  save();
  render();
});

monthSelect.addEventListener('change', () => {
  selectedMonth = monthSelect.value === today().slice(0, 7) ? null : monthSelect.value;
  renderAnalysis(today());
});

// ボタンで表示を切り替える。attribute の値が、表示する要素の id
function setupTabs(attribute, onChange) {
  const tabs = document.querySelectorAll(`[${attribute}]`);
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((other) => {
        const selected = other === tab;
        other.setAttribute('aria-pressed', String(selected));
        document.getElementById(other.getAttribute(attribute)).hidden = !selected;
      });
      onChange();
    });
  });
}
// ハンバーガーメニューの開け閉め
const menu = document.getElementById('menu');
const menuButton = document.getElementById('menu-button');
function setMenu(open) {
  menu.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
}
menuButton.addEventListener('click', () => setMenu(menu.hidden));
// メニューの外を押すか、Esc キーで閉じる
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target) && !menuButton.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

setupTabs('data-view', () => {
  const current = menu.querySelector('[aria-pressed="true"]');
  document.getElementById('current-view').textContent = current.textContent;
  setMenu(false);
  window.scrollTo(0, 0);
  scrollToToday(); // 隠れている間は位置を合わせられないので、表示した後に行う
});

// 開いたまま日付が変わったら表示を更新する
function refreshIfDateChanged() {
  if (shownDate !== today()) render();
}
setInterval(refreshIfDateChanged, 60 * 1000);
document.addEventListener('visibilitychange', refreshIfDateChanged);

// 別のタブで記録が変わったら読み直す
window.addEventListener('storage', () => {
  load();
  render();
});

fillWeekdays(addWeekdays, ALL_WEEKDAYS);
load();
render();
