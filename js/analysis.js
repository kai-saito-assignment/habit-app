// 分析画面: まとめ、カレンダー、棒グラフ、数字、日ごとの表（見るだけ）

const tableWrap = document.getElementById('table-wrap');
const monthSelect = document.getElementById('month-select');

let selectedMonth = null; // 分析画面で選んだ月。null は今月

// 「くわしい数字」のカード1枚
function createKpiCard(title, value, unit, previous) {
  const card = createElement('div', 'kpi', '');
  card.append(
    createElement('span', '', title),
    createElement('strong', '', `${value}${unit}`),
    createElement('small', '', compareText(value, previous)),
  );
  return card;
}

// 習慣ごとの達成日数（棒グラフ）の1件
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

// 分析画面の目標は、結果を見るだけ
function renderMonthGoal(date, month, done) {
  const goal = goalFor(goals, month);
  document.getElementById('month-goal').textContent = goalText(goal, done, month === date.slice(0, 7));
  setGoalBar('month-goal-bar', 'month-goal-fill', goal, done);
}

// 「表示する月」の選択肢を作る
function renderMonthOptions(months, month) {
  monthSelect.replaceChildren(...months.map((value) => {
    const [year, number] = value.split('-').map(Number);
    const option = createElement('option', '', `${year}年${number}月`);
    option.value = value;
    return option;
  }));
  monthSelect.value = month;
}

// 分析画面を、選んでいる月の内容で描き直す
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

// ===== 分析画面の操作 =====

// 月を選び直したら描き直す
monthSelect.addEventListener('change', () => {
  selectedMonth = monthSelect.value === today().slice(0, 7) ? null : monthSelect.value;
  renderAnalysis(today());
});
