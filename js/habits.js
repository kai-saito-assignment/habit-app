// タスク設定画面: 追加・削除、やる曜日、メモ

const manageList = document.getElementById('manage-list');
const form = document.getElementById('add-form');
const input = document.getElementById('habit-name');
const addWeekdays = document.getElementById('add-weekdays');

// 「タスク設定」の1件。曜日・メモ・削除を設定する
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

// タスク設定画面を描き直す
function renderHabits() {
  manageList.replaceChildren(...habits.map(createManageItem));
  input.disabled = !canSave;
}

// ===== タスク設定の操作 =====

// 「追加」を押したら、新しい習慣を作って保存する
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
