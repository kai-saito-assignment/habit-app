// 実行方法: プロジェクトのフォルダで node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  formatDate, previousDay, countStreak, countDoneOn, toggleDate, summarizeMonth,
  createSampleHabits, removeSampleHabits,
} = require('../logic.js');

test('サンプル: 今日は未達成で、月初でも連続日数が表示される', () => {
  const samples = createSampleHabits('2027-01-01');
  assert.equal(samples.length, 3);
  assert.equal(countDoneOn(samples, '2027-01-01'), 0);
  for (const sample of samples) {
    assert.ok(countStreak(sample.doneDates, '2027-01-01') > 0);
    assert.ok(sample.doneDates.every((date) => date >= sample.createdAt));
  }
});

test('サンプル削除: 自分で追加した習慣は残る', () => {
  const mine = habit('2026-12-29', []);
  const result = removeSampleHabits([...createSampleHabits('2026-12-29'), mine]);
  assert.deepEqual(result, [mine]);
});

// テスト用の架空の習慣を作る
function habit(createdAt, doneDates) {
  return { name: '架空の習慣', createdAt, doneDates };
}

test('日付は端末の時刻で作り、夜0時に切り替わる', () => {
  assert.equal(formatDate(new Date(2026, 11, 29, 23, 59, 59)), '2026-12-29');
  assert.equal(formatDate(new Date(2026, 11, 30, 0, 0, 0)), '2026-12-30');
});

test('前の日: 月初・年初・うるう年', () => {
  assert.equal(previousDay('2026-12-01'), '2026-11-30');
  assert.equal(previousDay('2027-01-01'), '2026-12-31');
  assert.equal(previousDay('2028-03-01'), '2028-02-29');
});

test('連続日数: 今日が達成済みなら今日から数える', () => {
  assert.equal(countStreak(['2026-12-27', '2026-12-28', '2026-12-29'], '2026-12-29'), 3);
});

test('連続日数: 今日がまだなら昨日から数える', () => {
  assert.equal(countStreak(['2026-12-27', '2026-12-28'], '2026-12-29'), 2);
});

test('連続日数: 1日抜けたら途切れる', () => {
  assert.equal(countStreak(['2026-12-25', '2026-12-26', '2026-12-28', '2026-12-29'], '2026-12-29'), 2);
  assert.equal(countStreak(['2026-12-27'], '2026-12-29'), 0);
  assert.equal(countStreak([], '2026-12-29'), 0);
});

test('日またぎ: 翌日は未達成になり、連続日数は保たれる', () => {
  const habits = [habit('2026-12-28', ['2026-12-28', '2026-12-29'])];
  assert.equal(countDoneOn(habits, '2026-12-29'), 1);
  assert.equal(countDoneOn(habits, '2026-12-30'), 0);
  assert.equal(countStreak(habits[0].doneDates, '2026-12-30'), 2);
});

test('「できた」は押すたびに記録と取り消しが切り替わる', () => {
  const once = toggleDate([], '2026-12-29');
  assert.deepEqual(once, ['2026-12-29']);
  assert.deepEqual(toggleDate(once, '2026-12-29'), []);
});

test('月またぎ: 集計は0から、連続日数は続き、記録は残る', () => {
  const habits = [habit('2026-12-30', ['2026-12-30', '2026-12-31'])];
  const result = summarizeMonth(habits, '2027-01-01');
  assert.equal(result.month, 1);
  assert.equal(result.totalDone, 0);
  assert.equal(result.perfectDays, 0);
  assert.deepEqual(result.perHabit[0], { name: '架空の習慣', done: 0, days: 1 });
  assert.equal(countStreak(habits[0].doneDates, '2027-01-01'), 2);
  assert.equal(habits[0].doneDates.length, 2);
});

test('途中で追加した習慣は追加日から数え、追加前の日に影響しない', () => {
  const habits = [
    habit('2026-12-01', ['2026-12-01', '2026-12-02', '2026-12-03']),
    habit('2026-12-03', []),
  ];
  const result = summarizeMonth(habits, '2026-12-03');
  assert.equal(result.perHabit[0].days, 3);
  assert.equal(result.perHabit[1].days, 1);
  assert.equal(result.totalDone, 3);
  assert.equal(result.perfectDays, 2); // 12/3 だけは全部できていない
});

test('習慣が0個の日は「全部できた日」に数えない', () => {
  assert.equal(summarizeMonth([], '2026-12-29').perfectDays, 0);
  const result = summarizeMonth([habit('2026-12-29', ['2026-12-29'])], '2026-12-29');
  assert.equal(result.perfectDays, 1);
});

test('習慣を削除すると、集計からも消える', () => {
  const keep = habit('2026-12-28', ['2026-12-28']);
  const removed = habit('2026-12-28', ['2026-12-29']);
  assert.equal(summarizeMonth([keep, removed], '2026-12-29').totalDone, 2);
  assert.equal(summarizeMonth([keep], '2026-12-29').totalDone, 1);
});

// 画面での確認とは別に、危ない書き方が混ざっていないかも調べる
test('タグ対策: app.js で文字をHTMLとして解釈する書き方を使っていない', () => {
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
  assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
});
