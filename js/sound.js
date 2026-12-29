// ボタンを押したときの効果音。
// 音声ファイルは使わず、ブラウザの機能（Web Audio API）でその場で音を作る

// 音の高さ（周波数 Hz）を、鳴らす順に並べる
const SOUNDS = {
  tap: [660], // ふつうのボタン: 短く「ピッ」
  done: [523, 659, 784], // 「できた」: 上がっていく「ド・ミ・ソ」
  undo: [392, 294], // 取り消し: 下がる音
};

let audio = null; // 音を出す装置。ブラウザの決まりで、最初に押されたときに用意する

function playSound(name) {
  try {
    if (!audio) audio = new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    SOUNDS[name].forEach((frequency, i) => {
      const start = audio.currentTime + i * 0.08; // 1音ずつ少し遅らせる
      const tone = audio.createOscillator(); // 音の元
      const volume = audio.createGain(); // 音量のつまみ
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.12, start);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.12); // だんだん小さくする
      tone.connect(volume).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.12);
    });
  } catch (error) {
    // 音を出せないブラウザでも、アプリはそのまま使えるようにする
  }
}

// どのボタンが押されても、ここでまとめて音を鳴らす。
// 最後の true は「ボタン本来の処理より先に動く」という指定。
// 先に動くので、「できた」を付けるのか取り消すのかを、押す前の状態で判断できる
document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (!button.classList.contains('habit-button')) playSound('tap');
  else playSound(button.getAttribute('aria-pressed') === 'true' ? 'undo' : 'done');
}, true);
