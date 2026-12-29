// 全体のまとめ役: 画面の描き直し、メニュー、起動の処理（最後に読み込む）

// いま画面に表示している日付
let shownDate = '';

// データが変わったら呼ぶ。3つの画面をすべて描き直す
function render() {
  shownDate = today();

  renderHome(shownDate);
  renderHomeGoal(shownDate);
  renderHabits();
  document.getElementById('sample-notice').hidden = !habits.some((habit) => habit.isSample);
  renderAnalysis(shownDate);
}

// 「サンプルデータを削除」ボタン
document.getElementById('delete-samples').addEventListener('click', () => {
  const ok = confirm('サンプルの習慣をすべて削除しますか？\nサンプルの記録も集計から消えます。自分で追加した習慣は残ります。');
  if (!ok) return;
  habits = removeSampleHabits(habits);
  if (goalsAreSample) {
    goals = {};
    goalsAreSample = false;
  }
  save();
  render();
});

// ボタンで表示を切り替える。attribute の値が、表示する要素の id
function setupTabs(attribute, onChange) {
  const tabs = document.querySelectorAll(`[${attribute}]`);
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((other) => {
        const selected = other === tab;
        other.setAttribute('aria-pressed', String(selected));
        document.getElementById(other.getAttribute(attribute)).hidden = !selected;
      });
      onChange();
    });
  });
}

// ハンバーガーメニューの開け閉め
const menu = document.getElementById('menu');
const menuButton = document.getElementById('menu-button');
function setMenu(open) {
  menu.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
}
menuButton.addEventListener('click', () => setMenu(menu.hidden));
// メニューの外を押すか、Esc キーで閉じる
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target) && !menuButton.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

// 画面を選んだあとの処理
setupTabs('data-view', () => {
  const current = menu.querySelector('[aria-pressed="true"]');
  document.getElementById('current-view').textContent = current.textContent;
  setMenu(false);
  window.scrollTo(0, 0);
  scrollToToday(); // 隠れている間は位置を合わせられないので、表示した後に行う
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

// 最初の表示
fillWeekdays(addWeekdays, ALL_WEEKDAYS);
load();
render();
