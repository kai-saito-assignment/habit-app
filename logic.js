// 計算だけを行うファイル。画面や保存には触らない。
// 日付は 'YYYY-MM-DD' の文字列で扱い、「今日」は呼び出す側から受け取る。
// この形の文字列は、そのまま大小比較すると日付の順になる。

const WEEKDAY_NAMES = ['日', '月', '火', '水', '木', '金', '土']; // 番号 0〜6 に対応
const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

// Date を端末の時刻のまま 'YYYY-MM-DD' にする
function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 前の日を返す（月初や年初も Date が自動で調整する）
function previousDay(dateText) {
  const [year, month, day] = dateText.split('-').map(Number);
  return formatDate(new Date(year, month - 1, day - 1));
}

// 曜日の番号（0=日曜日）
function weekdayOf(dateText) {
  const [year, month, day] = dateText.split('-').map(Number);
  return new Date(year, month - 1, day).getDay();
}

// その日に有効だった曜日の設定。
// schedules は { from: いつから, days: 曜日の番号 } の一覧（古い順）。無ければ毎日
function weekdaysOn(habit, date) {
  const schedules = habit.schedules || [];
  const current = schedules.filter((schedule) => schedule.from <= date).pop();
  return current ? current.days : ALL_WEEKDAYS;
}

// その日が「やる日」か（追加前の日は対象外）
function isScheduled(habit, date) {
  return date >= habit.createdAt && weekdaysOn(habit, date).includes(weekdayOf(date));
}

// 曜日の設定を today から変えた、新しい一覧を返す。過去の設定は残す
function changeWeekdays(habit, days, today) {
  const past = (habit.schedules || []).filter((schedule) => schedule.from < today);
  if (past.length === 0 && habit.createdAt < today) {
    past.push({ from: habit.createdAt, days: ALL_WEEKDAYS });
  }
  return [...past, { from: today, days }];
}

// 連続回数。今日が達成済みなら今日から、まだなら昨日からさかのぼる。
// お休みの日は数えず、途切れもしない
function countStreak(habit, today) {
  const done = new Set(habit.doneDates);
  let day = done.has(today) ? today : previousDay(today);
  let streak = 0;
  while (day >= habit.createdAt) {
    if (isScheduled(habit, day)) {
      if (!done.has(day)) break;
      streak += 1;
    }
    day = previousDay(day);
  }
  return streak;
}

// 今日やる習慣の数と、そのうち達成した数
function countToday(habits, today) {
  const planned = habits.filter((habit) => isScheduled(habit, today));
  const done = planned.filter((habit) => habit.doneDates.includes(today)).length;
  return { planned: planned.length, done };
}

// 「できた」と「取り消し」を切り替えた、新しい日付の一覧を返す
function toggleDate(doneDates, today) {
  if (doneDates.includes(today)) {
    return doneDates.filter((date) => date !== today);
  }
  return [...doneDates, today];
}

// その月の1日から、指定した日までの日付の一覧
function datesOfMonthUntil(until) {
  const yearMonth = until.slice(0, 8); // 'YYYY-MM-'
  const lastDay = Number(until.slice(8));
  return Array.from({ length: lastDay }, (_, i) => yearMonth + String(i + 1).padStart(2, '0'));
}

// その月の末日
function endOfMonth(dateText) {
  const [year, month] = dateText.split('-').map(Number);
  return formatDate(new Date(year, month, 0)); // 翌月の0日目 = 今月の末日
}

// 前月の同じ日（前月にその日が無ければ前月の末日）
function sameDayLastMonth(today) {
  const [year, month, day] = today.split('-').map(Number);
  const lastDay = new Date(year, month - 1, 0).getDate();
  return formatDate(new Date(year, month - 2, Math.min(day, lastDay)));
}

// 指定した期間の「設定した件数」「達成した件数」「全部できた日数」
function countPeriod(habits, dates) {
  const total = { planned: 0, done: 0, perfectDays: 0 };
  dates.forEach((date) => {
    const { planned, done } = countToday(habits, date);
    total.planned += planned;
    total.done += done;
    if (planned > 0 && planned === done) total.perfectDays += 1;
  });
  return total;
}

function summarizeMonth(habits, today) {
  const dates = datesOfMonthUntil(today);
  const previousEnd = sameDayLastMonth(today);

  const perHabit = habits.map((habit) => {
    const { planned, done } = countPeriod([habit], dates);
    return { name: habit.name, done, days: planned };
  });

  return {
    month: Number(today.slice(5, 7)),
    current: countPeriod(habits, dates),
    previous: countPeriod(habits, datesOfMonthUntil(previousEnd)),
    previousEnd,
    perHabit,
  };
}

// 前月比の表示用の文章
function compareText(current, previous) {
  if (previous === 0) return '前月のデータなし';
  const diff = current - previous;
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '±';
  return `前月比 ${Math.round((current / previous) * 100)}%（${sign}${Math.abs(diff)}）`;
}

// 表の1マス。追加前とこれからの日は空欄
function cellMark(habit, date, today) {
  if (date < habit.createdAt || date > today) return '';
  if (!isScheduled(habit, date)) return 'ー';
  return habit.doneDates.includes(date) ? '〇' : '✕';
}

// 今日から n 日前の日付
function daysBefore(today, n) {
  let day = today;
  for (let i = 0; i < n; i += 1) day = previousDay(day);
  return day;
}

// 初めて開いたときに表示する、架空のサンプル。
// 今日を基準に作り、前月比が出るように前の月の記録も入れる。今日の分は未達成にする
function createSampleHabits(today) {
  // ago = 何日前か。isDone が true の日を達成済みにする
  const sample = (id, name, memo, days, startAgo, isDone) => {
    const createdAt = daysBefore(today, startAgo);
    const habit = {
      id, name, memo, isSample: true, createdAt, schedules: [{ from: createdAt, days }],
    };
    habit.doneDates = Array.from({ length: startAgo }, (_, i) => startAgo - i)
      .filter(isDone)
      .map((ago) => daysBefore(today, ago))
      .filter((date) => isScheduled(habit, date));
    return habit;
  };

  return [
    sample('sample-1', '読書（サンプル）', '寝る前に10ページ', ALL_WEEKDAYS, 65,
      (ago) => (ago > 29 ? ago % 3 !== 0 : ago !== 13 && ago !== 21)),
    sample('sample-2', 'ストレッチ（サンプル）', 'お風呂のあと5分', [1, 3, 5], 65,
      (ago) => ago % 4 !== 0),
    sample('sample-3', '早起き（サンプル）', '6時半に起きる', [1, 2, 3, 4, 5], 9,
      (ago) => ago !== 4 && ago !== 7),
  ];
}

// サンプルだけを取り除く（自分で追加した習慣は残す）
function removeSampleHabits(habits) {
  return habits.filter((habit) => !habit.isSample);
}

// Node.js のテストから読み込めるようにする（ブラウザでは何もしない）
if (typeof module !== 'undefined') {
  module.exports = {
    formatDate, previousDay, weekdayOf, isScheduled, changeWeekdays, countStreak, countToday,
    toggleDate, endOfMonth, sameDayLastMonth, summarizeMonth, compareText, cellMark,
    createSampleHabits, removeSampleHabits,
  };
}
