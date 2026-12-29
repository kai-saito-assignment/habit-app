// データの持ち方と、ブラウザへの保存・読み込み（localStorage）

const STORAGE_KEY = 'habit-app';
const message = document.getElementById('message'); // 保存の失敗などを知らせる場所

// どの画面からも使うデータ
let habits = []; // 習慣の一覧
let goals = {}; // 月ごとの目標回数（例: { '2026-12': 60 }）
let goalsAreSample = false; // サンプルの目標なら、サンプルと一緒に削除する
let canSave = true; // 保存データが読めないときは false にして、上書きを防ぐ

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

// 保存データを読み込む。初めてのときはサンプルを入れる。
// 壊れていて読めないときは、上書きしないように canSave を false にする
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

// 習慣と目標をまとめて保存する
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ habits, goals, goalsAreSample }));
    message.textContent = '';
  } catch (error) {
    message.textContent = '保存できませんでした。ページを閉じると記録が消える可能性があります。';
  }
}
