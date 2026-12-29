// 画面の操作と、保存・読み込みを行うファイル

const STORAGE_KEY = 'habit-app';
const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 画面では月曜日から並べる

const message = document.getElementById('message');
const summary = document.getElementById('summary');
const list = document.getElementById('habit-list');
const form = document.getElementById('add-form');
const input = document.getElementById('habit-name');
const addWeekdays = document.getElementById('add-weekdays');
const tableWrap = document.getElementById('table-wrap');

let habits = [];
let canSave = true; // 保存データが読めないときは false にして、上書きを防ぐ
let shownDate = ''; // いま画面に表示している日付
const pickedDates = {}; // 習慣ごとの「日付を指定」で選んでいる日（保存はしない）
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
  } catch (error) {
    habits = [];
    canSave = false;
    message.textContent = '保存データを読み込めませんでした。データを守るため、追加はできません。';
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ habits }));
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

function createHabitItem(habit, date) {
  const item = document.createElement('li');
  const name = createElement('span', 'name', habit.name);
  const streak = createElement('span', 'streak', `連続${countStreak(habit, date)}日`);

  const scheduled = isScheduled(habit, date);
  const done = scheduled && habit.doneDates.includes(date);
  const doneText = !scheduled ? '今日はお休み' : done ? '✓ できた' : 'できた';
  const doneButton = createButton(doneText, 'done-button', () => {
    habit.doneDates = toggleDate(habit.doneDates, today());
    save();
    render();
  });
  doneButton.disabled = !scheduled;
  doneButton.setAttribute('aria-pressed', String(done));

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

  item.append(name, streak, doneButton, deleteButton, createPastRecord(habit, date), weekdays, memo);
  return item;
}

// 入力し忘れた日の記録。日付を選んで「できた」を付ける（もう一度で取り消し）
function createPastRecord(habit, date) {
  const box = createElement('div', 'past-record', '');

  const picker = document.createElement('input');
  picker.type = 'date';
  picker.min = habit.createdAt;
  picker.max = date;
  picker.setAttribute('aria-label', `${habit.name}の記録する日`);
  const yesterday = previousDay(date);
  picker.value = pickedDates[habit.id] || (yesterday < habit.createdAt ? date : yesterday);

  const note = createElement('small', 'past-note', '');
  const button = createButton('', 'past-button', () => {
    const status = dateStatus(habit, picker.value, today());
    if (status !== 'open' && status !== 'done') return;
    habit.doneDates = toggleDate(habit.doneDates, picker.value);
    save();
    render();
  });

  // 選んだ日の状態に合わせて、ボタンと説明を変える
  const update = () => {
    const status = dateStatus(habit, picker.value, date);
    const notes = {
      empty: '日付を選んでください',
      future: 'これからの日は記録できません',
      before: '習慣を追加する前の日は記録できません',
      rest: 'この日はお休みです',
      done: 'この日は「できた」を記録済みです',
      open: 'この日はまだ記録がありません',
    };
    note.textContent = notes[status];
    button.textContent = status === 'done' ? 'この日を取り消す' : 'この日をできた';
    button.disabled = status !== 'open' && status !== 'done';
  };
  picker.addEventListener('input', () => {
    pickedDates[habit.id] = picker.value;
    update();
  });
  update();

  box.append(createElement('span', 'past-title', '日付を指定して記録'), picker, button, note);
  return box;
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
      row.append(createElement('td', cellClass(day), cellMark(habit, day, date)));
    });
  });
  return table;
}

// 表の「今日」の列が見えるように、横の位置を合わせる
function scrollToToday() {
  const cell = tableWrap.querySelector('th.today');
  if (cell) tableWrap.scrollLeft = cell.offsetLeft + cell.offsetWidth - tableWrap.clientWidth;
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
  tableWrap.replaceChildren(createMonthTable(date, shownMonth));
  tableWrap.scrollLeft = 0;
  document.getElementById('stats-list').replaceChildren(...perHabit.map(createStatItem));
  scrollToToday();
}

function render() {
  shownDate = today();

  const { planned, done } = countToday(habits, shownDate);
  if (habits.length === 0) {
    summary.textContent = '習慣を追加しましょう';
  } else if (planned === 0) {
    summary.textContent = '今日はお休みです';
  } else {
    summary.textContent = `今日の達成 ${done} / ${planned}`;
  }

  list.replaceChildren(...habits.map((habit) => createHabitItem(habit, shownDate)));
  input.disabled = !canSave;
  document.getElementById('sample-notice').hidden = !habits.some((habit) => habit.isSample);
  renderAnalysis(shownDate);
}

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
  save();
  render();
});

monthSelect.addEventListener('change', () => {
  selectedMonth = monthSelect.value === today().slice(0, 7) ? null : monthSelect.value;
  renderAnalysis(today());
});

// 「記録」と「分析」の切り替え
const tabs = document.querySelectorAll('[data-view]');
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((other) => {
      const selected = other === tab;
      other.setAttribute('aria-pressed', String(selected));
      document.getElementById(other.dataset.view).hidden = !selected;
    });
    scrollToToday(); // 隠れている間は位置を合わせられないので、表示した後に行う
  });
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
