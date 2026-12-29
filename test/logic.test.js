// 実行方法: プロジェクトのフォルダで node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  formatDate, previousDay, weekdayOf, isScheduled, changeWeekdays, countStreak, countToday,
  toggleDate, endOfMonth, sameDayLastMonth, summarizeMonth, compareText, cellMark,
  createSampleHabits, removeSampleHabits, upgradeSamples, listMonths, dateStatus, dayLevel, countTotal, streakText, monthMessage, goalFor, goalText, forecastMonth,
} = require('../js/logic.js');

const MON_WED_FRI = [1, 3, 5];

// テスト用の架空の習慣を作る。days を指定しなければ毎日
function habit(createdAt, doneDates, days) {
  const result = { name: '架空の習慣', createdAt, doneDates };
  if (days) result.schedules = [{ from: createdAt, days }];
  return result;
}

test('日付は端末の時刻で作り、夜0時に切り替わる', () => {
  assert.equal(formatDate(new Date(2026, 11, 29, 23, 59, 59)), '2026-12-29');
  assert.equal(formatDate(new Date(2026, 11, 30, 0, 0, 0)), '2026-12-30');
});

test('前の日・曜日・末日・前月の同じ日', () => {
  assert.equal(previousDay('2027-01-01'), '2026-12-31');
  assert.equal(previousDay('2028-03-01'), '2028-02-29');
  assert.equal(weekdayOf('2026-12-29'), 2); // 火曜日
  assert.equal(endOfMonth('2027-02-10'), '2027-02-28');
  assert.equal(sameDayLastMonth('2026-12-29'), '2026-11-29');
  assert.equal(sameDayLastMonth('2027-03-31'), '2027-02-28');
  assert.equal(sameDayLastMonth('2027-01-15'), '2026-12-15');
});

test('連続回数: 今日が達成済みなら今日から、まだなら昨日から', () => {
  const h = habit('2026-12-01', ['2026-12-27', '2026-12-28']);
  assert.equal(countStreak(h, '2026-12-29'), 2);
  h.doneDates.push('2026-12-29');
  assert.equal(countStreak(h, '2026-12-29'), 3);
});

test('連続回数: やる日が1日抜けたら途切れる', () => {
  const h = habit('2026-12-01', ['2026-12-25', '2026-12-26', '2026-12-28', '2026-12-29']);
  assert.equal(countStreak(h, '2026-12-29'), 2);
});

test('連続回数: お休みの日では途切れない', () => {
  // 12/23(水) 12/25(金) 12/28(月)
  const h = habit('2026-12-01', ['2026-12-23', '2026-12-25', '2026-12-28'], MON_WED_FRI);
  assert.equal(countStreak(h, '2026-12-29'), 3);
});

test('お休みの日は、今日の件数に入らない', () => {
  const habits = [habit('2026-12-01', [], MON_WED_FRI), habit('2026-12-01', ['2026-12-29'])];
  assert.deepEqual(countToday(habits, '2026-12-29'), { planned: 1, done: 1 });
});

test('曜日の変更は今日から。過去の設定は変わらない', () => {
  const h = habit('2026-12-01', []);
  h.schedules = changeWeekdays(h, MON_WED_FRI, '2026-12-29');
  assert.equal(isScheduled(h, '2026-12-27'), true); // 変更前の日曜日
  assert.equal(isScheduled(h, '2026-12-29'), false); // 変更後の火曜日
  h.schedules = changeWeekdays(h, [2], '2026-12-29'); // 同じ日にもう一度変える
  assert.equal(h.schedules.length, 2);
  assert.equal(isScheduled(h, '2026-12-29'), true);
});

test('日またぎ: 翌日は未達成になり、連続回数は保たれる', () => {
  const habits = [habit('2026-12-28', ['2026-12-28', '2026-12-29'])];
  assert.equal(countToday(habits, '2026-12-30').done, 0);
  assert.equal(countStreak(habits[0], '2026-12-30'), 2);
});

test('「できた」は押すたびに記録と取り消しが切り替わる', () => {
  const once = toggleDate([], '2026-12-29');
  assert.deepEqual(once, ['2026-12-29']);
  assert.deepEqual(toggleDate(once, '2026-12-29'), []);
});

test('月またぎ: 今月は0から数え、前月の記録は前月比に使う', () => {
  const h = habit('2026-12-01', ['2026-12-01', '2026-12-31']);
  const result = summarizeMonth([h], '2027-01-01');
  assert.deepEqual(result.current, { planned: 1, done: 0, perfectDays: 0 });
  assert.deepEqual(result.previous, { planned: 1, done: 1, perfectDays: 1 });
  assert.equal(countStreak(h, '2027-01-01'), 1);
  assert.equal(h.doneDates.length, 2);
});

test('途中で追加した習慣は追加日から数え、追加前の日に影響しない', () => {
  const habits = [
    habit('2026-12-01', ['2026-12-01', '2026-12-02', '2026-12-03']),
    habit('2026-12-03', []),
  ];
  const result = summarizeMonth(habits, '2026-12-03');
  assert.deepEqual(result.current, { planned: 4, done: 3, perfectDays: 2 });
  assert.equal(result.perHabit[1].planned, 1);
});

test('習慣が0個の日は「全部できた日」に数えない', () => {
  assert.equal(summarizeMonth([], '2026-12-29').current.perfectDays, 0);
});

test('表の記号: 〇 ✕ ー と空欄', () => {
  const h = habit('2026-12-21', ['2026-12-21'], MON_WED_FRI);
  const mark = (date) => cellMark(h, date, '2026-12-29');
  assert.equal(mark('2026-12-21'), '〇');
  assert.equal(mark('2026-12-23'), '✕');
  assert.equal(mark('2026-12-22'), 'ー');
  assert.equal(mark('2026-12-20'), ''); // 追加前
  assert.equal(mark('2026-12-30'), ''); // これからの日
});

test('前月比の文章', () => {
  assert.equal(compareText(12, 10), '前月比 120%（+2）');
  assert.equal(compareText(5, 10), '前月比 50%（−5）');
  assert.equal(compareText(10, 10), '前月比 100%（±0）');
  assert.equal(compareText(3, 0), '前月のデータなし');
});

test('サンプル: 今日は未達成で、前月比に使う記録がある', () => {
  const samples = createSampleHabits('2027-01-01');
  assert.equal(countToday(samples, '2027-01-01').done, 0);
  assert.ok(summarizeMonth(samples, '2027-01-01').previous.done > 0);
  for (const sample of samples) {
    assert.ok(countStreak(sample, '2027-01-01') > 0);
    assert.ok(sample.doneDates.every((date) => isScheduled(sample, date)));
  }
});

test('サンプル削除: 自分で追加した習慣は残る', () => {
  const mine = habit('2026-12-29', []);
  assert.deepEqual(removeSampleHabits([...createSampleHabits('2026-12-29'), mine]), [mine]);
});

test('サンプル: 3か月前の1日から始まり、どれもお休みの曜日がある', () => {
  for (const sample of createSampleHabits('2026-12-29')) {
    assert.equal(sample.createdAt, '2026-09-01');
    assert.ok(sample.schedules[0].days.length < 7);
  }
});

test('古いサンプルだけ入れ替える。削除した分は戻さず、自分の習慣は変えない', () => {
  const old = { id: 'sample-2', name: '古い', isSample: true, createdAt: '2026-12-01', doneDates: [] };
  const mine = habit('2026-12-29', []);
  const result = upgradeSamples([old, mine], '2026-12-29');
  assert.equal(result.length, 2);
  assert.equal(result[0].createdAt, '2026-09-01');
  assert.equal(result[1], mine);
});

test('月の一覧: いちばん古い習慣の月から今月まで', () => {
  assert.deepEqual(listMonths([habit('2026-11-20', [])], '2027-01-05'), ['2027-01', '2026-12', '2026-11']);
  assert.deepEqual(listMonths([], '2027-01-05'), ['2027-01']);
});

test('過去の月は、1か月まるごとで前月と比べる', () => {
  const h = habit('2026-10-01', ['2026-10-31', '2026-11-30']);
  const result = summarizeMonth([h], '2026-12-29', '2026-11');
  assert.deepEqual([result.current.planned, result.current.done], [30, 1]);
  assert.deepEqual([result.previous.planned, result.previous.done], [31, 1]);
});

test('日付を指定した記録: 記録できる日とできない日', () => {
  const h = habit('2026-12-21', ['2026-12-21'], MON_WED_FRI);
  const status = (date) => dateStatus(h, date, '2026-12-29');
  assert.equal(status('2026-12-21'), 'done');
  assert.equal(status('2026-12-28'), 'open');
  assert.equal(status('2026-12-27'), 'rest');
  assert.equal(status('2026-12-20'), 'before');
  assert.equal(status('2026-12-30'), 'future');
  assert.equal(status(''), 'empty');
});

test('サンプル: 最初の月（今日が12月なら9月）はほとんど未達成', () => {
  const samples = createSampleHabits('2026-12-29');
  const september = summarizeMonth(samples, '2026-12-29', '2026-09').current;
  const october = summarizeMonth(samples, '2026-12-29', '2026-10').current;
  assert.ok(september.done / september.planned < 0.15);
  assert.ok(october.done / october.planned > 0.5);
  assert.equal(september.perfectDays <= 2, true);
});

test('1日の合計の色の濃さ', () => {
  const habits = [habit('2026-12-01', ['2026-12-02', '2026-12-03']), habit('2026-12-01', ['2026-12-03'])];
  const level = (date) => dayLevel(habits, date, '2026-12-29');
  assert.equal(level('2026-12-01'), 0);
  assert.equal(level('2026-12-02'), 2);
  assert.equal(level('2026-12-03'), 3);
  assert.equal(level('2026-12-30'), null);
  assert.equal(level('2026-11-30'), null);
});

test('通算日数は、休んでも減らない', () => {
  const h = habit('2026-12-01', ['2026-12-01', '2026-12-02', '2026-12-20']);
  assert.equal(countTotal(h), 3);
  assert.equal(countStreak(h, '2026-12-29'), 0);
});

test('連続が0の日は、責めない言葉にする', () => {
  assert.equal(streakText(habit('2026-12-01', ['2026-12-20']), '2026-12-29'), '今日からまた再開');
  assert.equal(streakText(habit('2026-12-29', []), '2026-12-29'), '今日から始めよう');
  assert.equal(streakText(habit('2026-12-01', ['2026-12-28']), '2026-12-29'), '連続1日');
});

test('今月のひとこと', () => {
  assert.equal(monthMessage(42, 12, true), '今月は42回できました');
  assert.equal(monthMessage(6, 9, false), '9月は6回できました');
  assert.equal(monthMessage(0, 12, true), '今月はここから始めましょう');
});

test('月の目標: 決めていない月は直前の目標を引き継ぐ', () => {
  const goals = { '2026-10': 40, '2026-12': 60 };
  assert.equal(goalFor(goals, '2026-09'), 0);
  assert.equal(goalFor(goals, '2026-11'), 40);
  assert.equal(goalFor(goals, '2027-01'), 60);
  assert.equal(goalFor({ '2026-12': 0 }, '2026-12'), 0);
  assert.equal(goalFor({ '2026-12': '<b>' }, '2026-12'), 0);
});

test('月の目標の文章', () => {
  assert.equal(goalText(40, 33, true), '目標40回まで、あと7回');
  assert.equal(goalText(40, 41, true), '目標の40回を達成しました！');
  assert.equal(goalText(40, 6, false), '目標40回のうち6回できました');
  assert.equal(goalText(0, 6, true), '目標を入れると、あと何回かが分かります');
});

test('月末の見込み: 昨日までの割合が続くとして数える', () => {
  // 12/1〜12/28 のうち14日できた（半分）。残りは 12/29〜31 の3日
  const done = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
  const result = forecastMonth([habit('2026-12-01', done)], '2026-12-29');
  assert.deepEqual(result, { forecast: 16, max: 17 });
  assert.equal(forecastMonth([habit('2026-12-29', [])], '2026-12-29').forecast, null);
});

// 画面での確認とは別に、危ない書き方が混ざっていないかも調べる
test('タグ対策: 文字をHTMLとして解釈する書き方を使っていない', () => {
  const fs = require('node:fs');
  const folder = require('node:path').join(__dirname, '..', 'js');
  for (const name of fs.readdirSync(folder)) {
    const source = fs.readFileSync(require('node:path').join(folder, name), 'utf8');
    assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, name);
  }
});

// ブラウザは js/ のファイルをまとめて1つの空間で読むので、名前の重なりをまとめて調べる
test('画面のファイル同士で、同じ名前を二重に定義していない', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map((match) => match[1]);
  const source = files.map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
  assert.doesNotThrow(() => new (require('node:vm').Script)(source));
});
