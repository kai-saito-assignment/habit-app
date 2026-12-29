// 共通で使う部品。要素を作る、曜日のチェック欄を作る、など

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 画面では月曜日から並べる

// 今日の日付（端末の時刻）
function today() {
  return formatDate(new Date());
}

// 要素を作る。文字は textContent で入れるので、タグとして動かない
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

// ボタンを作り、押したときの処理を付ける
function createButton(text, className, onClick) {
  const button = createElement('button', className, text);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

// 曜日のチェックボックスを container に並べる
function fillWeekdays(container, checkedDays) {
  const labels = WEEKDAY_ORDER.map((day) => {
    const label = createElement('label', 'weekday', '');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = String(day);
    box.checked = checkedDays.includes(day);
    label.append(box, createElement('span', '', WEEKDAY_NAMES[day]));
    return label;
  });
  container.replaceChildren(...labels);
}

// チェックが付いている曜日の番号を集める
function checkedWeekdays(container) {
  return [...container.querySelectorAll('input:checked')].map((box) => Number(box.value));
}

// 例: 12月29日（火）
function dateLabel(date) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}月${day}日（${WEEKDAY_NAMES[weekdayOf(date)]}）`;
}
