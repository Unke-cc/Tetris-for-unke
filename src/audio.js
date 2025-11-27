let audioContext;
let soundEnabled = true;

export function initAudioSystem() {
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  } catch (_) {
    soundEnabled = false;
  }
}

export function ensureAudioReady() {
  if (!audioContext) initAudioSystem();
  if (audioContext && audioContext.state === 'suspended') audioContext.resume();
}

export function playSound(type) {
  if (!soundEnabled || !audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  let frequency, duration, volume;
  switch (type) {
    case 'move': frequency = 220; duration = 0.1; volume = 0.1; break;
    case 'rotate': frequency = 330; duration = 0.08; volume = 0.08; break;
    case 'drop': frequency = 110; duration = 0.15; volume = 0.15; break;
    case 'clear': frequency = 440; duration = 0.3; volume = 0.2; break;
    default: return;
  }
  oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
  oscillator.type = type === 'clear' ? 'square' : 'sine';
  gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + duration);
}

export function playClearSound(lineCount) {
  if (!soundEnabled || !audioContext) return;
  const frequencies = [440, 554, 659, 880];
  for (let i = 0; i < lineCount; i++) {
    setTimeout(() => {
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      oscillator.frequency.setValueAtTime(frequencies[i] || 880, audioContext.currentTime);
      oscillator.type = 'square';
      gainNode.gain.setValueAtTime(0.15, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.2);
    }, i * 50);
  }
}
