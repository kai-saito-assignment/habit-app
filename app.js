// 画面の操作と、保存・読み込みを行うファイル

const STORAGE_KEY = 'habit-app';

const message = document.getElementById('message');
const summary = document.getElementById('summary');
const list = document.getElementById('habit-list');
const form = document.getElementById('add-form');
const input = document.getElementById('habit-name');

let habits = [];
let canSave = true; // 保存データが読めないときは false にして、上書きを防ぐ
let shownDate = ''; // いま画面に表示している日付

function today() {
  return formatDate(new Date());
}

function isHabit(item) {
  return item !== null
    && typeof item === 'object'
    && typeof item.id === 'string'
    && typeof item.name === 'string'
    && typeof item.createdAt === 'string'
    && Array.isArray(item.doneDates);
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

// ボタンを作る。文字は textContent で入れるので、タグとして動かない
function createButton(text, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

function createHabitItem(habit, date) {
  const item = document.createElement('li');

  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = habit.name;

  const streak = document.createElement('span');
  streak.className = 'streak';
  streak.textContent = `連続${countStreak(habit.doneDates, date)}日`;

  const done = habit.doneDates.includes(date);
  const doneButton = createButton(done ? '✓ できた' : 'できた', 'done-button', () => {
    habit.doneDates = toggleDate(habit.doneDates, today());
    save();
    render();
  });
  doneButton.setAttribute('aria-pressed', String(done));

  const deleteButton = createButton('削除', 'delete-button', () => {
    const ok = confirm(`「${habit.name}」を削除しますか？\nこの習慣の記録も集計から消えます。`);
    if (!ok) return;
    habits = habits.filter((other) => other.id !== habit.id);
    save();
    render();
  });

  item.append(name, streak, doneButton, deleteButton);
  return item;
}

function createStatItem(habit) {
  const item = document.createElement('li');

  const name = document.createElement('span');
  name.className = 'name';
  name.textContent = habit.name;

  const count = document.createElement('span');
  count.textContent = `${habit.days}日中 ${habit.done}日`;

  // 棒グラフ: 外側の枠の中で、達成した割合だけ内側を塗る
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.setAttribute('aria-hidden', 'true'); // 同じ内容は上の文字で読める
  const fill = document.createElement('div');
  fill.className = 'bar-fill';
  fill.style.width = `${habit.days === 0 ? 0 : (habit.done / habit.days) * 100}%`;
  bar.append(fill);

  item.append(name, count, bar);
  return item;
}

function renderAnalysis(date) {
  const result = summarizeMonth(habits, date);
  document.getElementById('month-title').textContent = `${result.month}月のまとめ`;
  document.getElementById('total-done').textContent = `${result.totalDone}回`;
  document.getElementById('perfect-days').textContent = `${result.perfectDays}日`;
  document.getElementById('stats-empty').hidden = result.perHabit.length > 0;
  document.getElementById('stats-list').replaceChildren(...result.perHabit.map(createStatItem));
}

function render() {
  shownDate = today();

  if (habits.length === 0) {
    summary.textContent = '習慣を追加しましょう';
  } else {
    summary.textContent = `今日の達成 ${countDoneOn(habits, shownDate)} / ${habits.length}`;
  }

  list.replaceChildren(...habits.map((habit) => createHabitItem(habit, shownDate)));
  input.disabled = !canSave;
  document.getElementById('sample-notice').hidden = !habits.some((habit) => habit.isSample);
  renderAnalysis(shownDate);
}

form.addEventListener('submit', (event) => {
  event.preventDefault(); // ページの再読み込みを止める
  const name = input.value.trim();
  if (name === '' || !canSave) return;

  habits.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name,
    createdAt: today(),
    doneDates: [],
  });
  input.value = '';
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

// 「記録」と「分析」の切り替え
const tabs = document.querySelectorAll('[data-view]');
tabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    tabs.forEach((other) => {
      const selected = other === tab;
      other.setAttribute('aria-pressed', String(selected));
      document.getElementById(other.dataset.view).hidden = !selected;
    });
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

load();
render();
