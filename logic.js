// 計算だけを行うファイル。画面や保存には触らない。
// 日付は 'YYYY-MM-DD' の文字列で扱い、「今日」は呼び出す側から受け取る。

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

// 連続日数。今日が達成済みなら今日から、まだなら昨日からさかのぼる
function countStreak(doneDates, today) {
  const done = new Set(doneDates);
  let day = done.has(today) ? today : previousDay(today);
  let streak = 0;
  while (done.has(day)) {
    streak += 1;
    day = previousDay(day);
  }
  return streak;
}

// 今日達成した習慣の数
function countDoneOn(habits, today) {
  return habits.filter((habit) => habit.doneDates.includes(today)).length;
}

// 「できた」と「取り消し」を切り替えた、新しい日付の一覧を返す
function toggleDate(doneDates, today) {
  if (doneDates.includes(today)) {
    return doneDates.filter((date) => date !== today);
  }
  return [...doneDates, today];
}

// 今月の1日から今日までの日付の一覧
function datesOfMonthUntil(today) {
  const yearMonth = today.slice(0, 8); // 'YYYY-MM-'
  const lastDay = Number(today.slice(8));
  return Array.from({ length: lastDay }, (_, i) => yearMonth + String(i + 1).padStart(2, '0'));
}

// 今月の集計。'YYYY-MM-DD' は文字のまま大小比較すると日付の順になる
function summarizeMonth(habits, today) {
  const dates = datesOfMonthUntil(today);

  // 習慣ごと: 追加日より前の日は数えない
  const perHabit = habits.map((habit) => {
    const activeDates = dates.filter((date) => date >= habit.createdAt);
    const done = activeDates.filter((date) => habit.doneDates.includes(date)).length;
    return { name: habit.name, done, days: activeDates.length };
  });

  const totalDone = perHabit.reduce((sum, item) => sum + item.done, 0);

  // 全部できた日: その日にあった習慣が1個以上あり、すべて達成した日
  const perfectDays = dates.filter((date) => {
    const active = habits.filter((habit) => habit.createdAt <= date);
    return active.length > 0 && active.every((habit) => habit.doneDates.includes(date));
  }).length;

  return { month: Number(today.slice(5, 7)), totalDone, perfectDays, perHabit };
}

// 今日から n 日前の日付
function daysBefore(today, n) {
  let day = today;
  for (let i = 0; i < n; i += 1) day = previousDay(day);
  return day;
}

// 初めて開いたときに表示する、架空のサンプル。
// 今日を基準に作るので、いつ開いてもグラフと連続日数が表示される。今日の分は未達成にする
function createSampleHabits(today) {
  // ago = 何日前か。isDone が true の日を達成済みにする
  const sample = (id, name, startAgo, isDone) => ({
    id,
    name,
    isSample: true,
    createdAt: daysBefore(today, startAgo),
    doneDates: Array.from({ length: startAgo }, (_, i) => startAgo - i)
      .filter(isDone)
      .map((ago) => daysBefore(today, ago)),
  });

  return [
    sample('sample-1', '読書（サンプル）', 30, (ago) => ago !== 13 && ago !== 21),
    sample('sample-2', 'ストレッチ（サンプル）', 30, (ago) => ago % 4 !== 0),
    sample('sample-3', '早起き（サンプル）', 9, (ago) => ago !== 4 && ago !== 7),
  ];
}

// サンプルだけを取り除く（自分で追加した習慣は残す）
function removeSampleHabits(habits) {
  return habits.filter((habit) => !habit.isSample);
}

// Node.js のテストから読み込めるようにする（ブラウザでは何もしない）
if (typeof module !== 'undefined') {
  module.exports = {
    formatDate, previousDay, countStreak, countDoneOn, toggleDate, datesOfMonthUntil, summarizeMonth,
    createSampleHabits, removeSampleHabits,
  };
}
