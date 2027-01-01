export const WIDTH = 960, HEIGHT = 600;
export const DRAW_WIDTH = 96, DRAW_HEIGHT = 160;
export const SPEED = 215;
export const IDLE_FRAME_MS = 420, WALK_FRAME_MS = 115;
export const WALK_ORDER = [2, 3, 2, 4];
export const FRAME_NAMES = ['idle-1', 'idle-2', 'walk-neutral', 'walk-a', 'walk-b'];
const controls = new Set(['KeyW','KeyA','KeyS','KeyD']);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPlayer() {
  return { x: WIDTH/2, y: HEIGHT/2 + DRAW_HEIGHT/2, facing: -1,
    moving: false, elapsed: 0, horizontalInput: 0 };
}

export function pressKey(player, keys, code) {
  if (!controls.has(code)) return false;
  if (!keys.has(code)) {
    if (code === 'KeyA') player.horizontalInput = -1;
    if (code === 'KeyD') player.horizontalInput = 1;
  }
  keys.add(code);
  return true;
}

export function releaseKey(player, keys, code) {
  if (!controls.has(code)) return false;
  keys.delete(code);
  if (code === 'KeyA' && keys.has('KeyD')) player.horizontalInput = 1;
  if (code === 'KeyD' && keys.has('KeyA')) player.horizontalInput = -1;
  return true;
}

export function stepPlayer(player, keys, dt) {
  const left = keys.has('KeyA'), right = keys.has('KeyD');
  let dx = left === right ? 0 : left ? -1 : 1;
  if (left && right) dx = player.horizontalInput;
  const dy = Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
  if (dx !== 0) player.facing = Math.sign(dx);
  const magnitude = Math.hypot(dx, dy);
  const moving = magnitude > 0;
  if (moving !== player.moving) player.elapsed = 0;
  else player.elapsed += dt * 1000;
  player.moving = moving;
  if (!moving) return;
  player.x = clamp(player.x + dx/magnitude * SPEED * dt, DRAW_WIDTH/2, WIDTH - DRAW_WIDTH/2);
  player.y = clamp(player.y + dy/magnitude * SPEED * dt, DRAW_HEIGHT, HEIGHT);
}

export function currentFrame(player) {
  if (!player.moving) return { index: Math.floor(player.elapsed / IDLE_FRAME_MS) % 2, flip: false };
  return {
    index: WALK_ORDER[Math.floor(player.elapsed / WALK_FRAME_MS) % WALK_ORDER.length],
    flip: player.facing === 1
  };
}

export function drawPlayer(ctx, images, player) {
  const frame = currentFrame(player);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(player.x), Math.round(player.y));
  ctx.scale(frame.flip ? -1 : 1, 1);
  ctx.drawImage(images[frame.index], -DRAW_WIDTH/2, -DRAW_HEIGHT, DRAW_WIDTH, DRAW_HEIGHT);
  ctx.restore();
}

function boot() {
  const canvas = document.querySelector('#game');
  const status = document.querySelector('#status');
  const ctx = canvas.getContext('2d');
  const player = createPlayer();
  const keys = new Set();
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (pressKey(player, keys, event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (releaseKey(player, keys, event.code)) event.preventDefault();
  });
  window.addEventListener('blur', () => keys.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden) keys.clear(); });
  const images = FRAME_NAMES.map(name => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(name));
    img.src = './assets/' + name + '.png?v=1';
  }));
  Promise.all(images).then(frames => {
    status.textContent = 'W A S D 키로 움직여 보세요.';
    let previous = null;
    const tick = (time) => {
      const dt = previous === null ? 0 : Math.min((time - previous) / 1000, .05);
      previous = time;
      stepPlayer(player, keys, dt);
      ctx.fillStyle = '#303840';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      drawPlayer(ctx, frames, player);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }).catch(() => {
    status.textContent = '캐릭터 이미지를 불러오지 못했습니다. 페이지를 새로고침해 주세요.';
  });
}
if (typeof document !== 'undefined') boot();
