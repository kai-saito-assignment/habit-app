// 計算だけを行うファイル。画面や保存には触らない（だから自動テストできる）。
// 日付は 'YYYY-MM-DD' の文字列で扱い、「今日」は呼び出す側から受け取る。
// この形の文字列は、そのまま大小比較すると日付の順になる。

// ===== 日付 =====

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

// 前の月の末日
function endOfPreviousMonth(dateText) {
  const [year, month] = dateText.split('-').map(Number);
  return formatDate(new Date(year, month - 1, 0));
}

// 前月の同じ日（前月にその日が無ければ前月の末日）
function sameDayLastMonth(today) {
  const [year, month, day] = today.split('-').map(Number);
  const lastDay = new Date(year, month - 1, 0).getDate();
  return formatDate(new Date(year, month - 2, Math.min(day, lastDay)));
}

// count か月前の月の1日
function firstDayMonthsBefore(today, count) {
  const [year, month] = today.split('-').map(Number);
  return formatDate(new Date(year, month - 1 - count, 1));
}

// ===== 曜日の設定 =====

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

// ===== 記録と日数 =====

// 「できた」と「取り消し」を切り替えた、新しい日付の一覧を返す
function toggleDate(doneDates, today) {
  if (doneDates.includes(today)) {
    return doneDates.filter((date) => date !== today);
  }
  return [...doneDates, today];
}

// 日付を指定して記録するときの、その日の状態
function dateStatus(habit, date, today) {
  if (!date) return 'empty';
  if (date > today) return 'future';
  if (date < habit.createdAt) return 'before';
  if (!isScheduled(habit, date)) return 'rest';
  return habit.doneDates.includes(date) ? 'done' : 'open';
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

// 通算日数。これまでにできた日の数（休んでも減らない）
function countTotal(habit) {
  return new Set(habit.doneDates).size;
}

// 連続日数の表示。0 のときは責めずに、これからの言葉にする
function streakText(habit, today) {
  const streak = countStreak(habit, today);
  if (streak > 0) return `連続${streak}日`;
  return countTotal(habit) > 0 ? '今日からまた再開' : '今日から始めよう';
}

// 今日やる習慣の数と、そのうち達成した数
function countToday(habits, today) {
  const planned = habits.filter((habit) => isScheduled(habit, today));
  const done = planned.filter((habit) => habit.doneDates.includes(today)).length;
  return { planned: planned.length, done };
}

// ===== 月の集計 =====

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

// 記録がある月の一覧（'YYYY-MM'、新しい順）。いちばん古い習慣の追加月から今月まで
function listMonths(habits, today) {
  const oldest = habits.reduce((min, habit) => (habit.createdAt < min ? habit.createdAt : min), today);
  const months = [today.slice(0, 7)];
  let date = today;
  while (date.slice(0, 7) > oldest.slice(0, 7)) {
    date = endOfPreviousMonth(date);
    months.push(date.slice(0, 7));
  }
  return months;
}

// month（'YYYY-MM'）の集計。
// 今月は今日までを前月の同じ日までと比べ、過去の月は1か月まるごと同士で比べる
function summarizeMonth(habits, today, month = today.slice(0, 7)) {
  const isCurrent = month === today.slice(0, 7);
  const end = isCurrent ? today : endOfMonth(`${month}-01`);
  const previousEnd = isCurrent ? sameDayLastMonth(today) : endOfPreviousMonth(end);
  const dates = datesOfMonthUntil(end);

  const perHabit = habits.map((habit) => {
    const { planned, done } = countPeriod([habit], dates);
    const days = weekdaysOn(habit, end);
    return { name: habit.name, done, planned, createdAt: habit.createdAt, weekdays: days };
  });

  return {
    year: Number(month.slice(0, 4)),
    month: Number(month.slice(5, 7)),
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

// 分析画面のいちばん上のひとこと
function monthMessage(done, month, isCurrent) {
  const label = isCurrent ? '今月' : `${month}月`;
  if (done > 0) return `${label}は${done}回できました`;
  return isCurrent ? '今月はここから始めましょう' : `${label}の記録はありません`;
}

// ===== 目標 =====

// その月の目標回数。その月に決めていなければ、直前に決めた月の目標を引き継ぐ（0 は目標なし）
function goalFor(goals, month) {
  const latest = Object.keys(goals).filter((key) => key <= month).sort().pop();
  const goal = latest ? goals[latest] : 0;
  return Number.isInteger(goal) && goal > 0 ? goal : 0;
}

// 目標と実績から、表示する文章を作る
function goalText(goal, done, isCurrent) {
  if (goal === 0) return isCurrent ? '目標を入れると、あと何回かが分かります' : 'この月の目標はありません';
  if (done >= goal) return `目標の${goal}回を達成しました！`;
  return isCurrent ? `目標${goal}回まで、あと${goal - done}回` : `目標${goal}回のうち${done}回できました`;
}

// 今月の見込み。
// forecast: 昨日までのできた割合が、残りの予定でも続いた場合の回数（記録が足りなければ null）
// max: 残りを全部できた場合の回数
function forecastMonth(habits, today) {
  const dates = datesOfMonthUntil(endOfMonth(today));
  const past = countPeriod(habits, dates.filter((date) => date < today));
  const rest = countPeriod(habits, dates.filter((date) => date >= today));
  const done = past.done + rest.done;
  const remaining = rest.planned - rest.done;
  const forecast = past.planned === 0 ? null : done + Math.round((past.done / past.planned) * remaining);
  return { forecast, max: done + remaining };
}

// ===== 表とカレンダー =====

// 表の1マス。追加前とこれからの日は空欄
function cellMark(habit, date, today) {
  if (date < habit.createdAt || date > today) return '';
  if (!isScheduled(habit, date)) return 'ー';
  return habit.doneDates.includes(date) ? '〇' : '✕';
}

// 表の「1日の合計」の色の濃さ。0（何もできていない）〜3（全部できた）。対象外の日は null
function dayLevel(habits, date, today) {
  const { planned, done } = countToday(habits, date);
  if (date > today || planned === 0) return null;
  if (done === 0) return 0;
  if (done === planned) return 3;
  return done / planned < 0.5 ? 1 : 2;
}

// ===== サンプルデータ（すべて架空） =====

const SAMPLE_VERSION = 3; // サンプルの内容を変えたら増やす

// 初めて開いたときに表示する、架空のサンプル。
// 3か月前の1日から昨日までの記録を、今日を基準に作る。今日の分は未達成にする
function createSampleHabits(today) {
  const createdAt = firstDayMonthsBefore(today, 3);

  // offset は、習慣ごとに「できなかった日」をずらすための数
  const sample = (id, name, memo, days, offset) => {
    const habit = {
      id, name, memo, isSample: true, sampleVersion: SAMPLE_VERSION, createdAt,
      schedules: [{ from: createdAt, days }], doneDates: [],
    };
    let ago = 1;
    for (let date = previousDay(today); date >= createdAt; date = previousDay(date), ago += 1) {
      // 最初の月はほとんど手を付けていない。その後は、最近ほどできる日が増える
      let isDone;
      if (date.slice(0, 7) === createdAt.slice(0, 7)) {
        isDone = (ago + offset) % 11 === 0;
      } else {
        const interval = ago > 60 ? 3 : ago > 30 ? 4 : 7;
        isDone = (ago + offset) % interval !== 0;
      }
      if (isScheduled(habit, date) && isDone) habit.doneDates.unshift(date);
    }
    return habit;
  };

  return [
    sample('sample-1', '読書（サンプル）', '寝る前に10ページ', [1, 2, 3, 4, 5, 6], 0), // 日曜はお休み
    sample('sample-2', 'ストレッチ（サンプル）', 'お風呂のあと5分', [1, 3, 5], 2), // 月水金
    sample('sample-3', '早起き（サンプル）', '6時半に起きる', [1, 2, 3, 4, 5], 4), // 土日はお休み
  ];
}

// サンプル用の目標。サンプルの最初の月から引き継がれる
function createSampleGoals(today) {
  return { [firstDayMonthsBefore(today, 3).slice(0, 7)]: 55 };
}

// 保存されている古い内容のサンプルを、新しい内容に入れ替える。
// 削除したサンプルは戻さず、自分で追加した習慣は変えない
function upgradeSamples(habits, today) {
  const latest = createSampleHabits(today);
  return habits.map((habit) => {
    if (!habit.isSample || habit.sampleVersion === SAMPLE_VERSION) return habit;
    return latest.find((sample) => sample.id === habit.id) || habit;
  });
}

// サンプルだけを取り除く（自分で追加した習慣は残す）
function removeSampleHabits(habits) {
  return habits.filter((habit) => !habit.isSample);
}

// ===== テスト用の出力 =====

// Node.js のテストから読み込めるようにする（ブラウザでは何もしない）
if (typeof module !== 'undefined') {
  module.exports = {
    formatDate, previousDay, weekdayOf, isScheduled, changeWeekdays, countStreak, countToday,
    toggleDate, endOfMonth, sameDayLastMonth, summarizeMonth, compareText, cellMark,
    createSampleHabits, removeSampleHabits, upgradeSamples, listMonths, dateStatus, dayLevel, countTotal, streakText, monthMessage, goalFor, goalText, forecastMonth, createSampleGoals,
  };
}
