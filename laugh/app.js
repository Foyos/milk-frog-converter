import { GifEncoder, buildPalette } from './gif.js';

const SIDE = 64;
const DURATION = 11000;
const TRANSFORM_END = 5000 / DURATION;
const GIF_SIZE = 384;
const GIF_FRAME_DELAY = 8;
const find = id => document.getElementById(id);
const frog = find('frog');
const canvas = find('canvas');
const ctx = canvas.getContext('2d', {alpha: false});
const stage = find('stage');
const stageLabel = find('stage-label');
const choose = find('choose');
const fileInput = find('file');
const play = find('play');
const progress = find('progress');
const percent = find('percent');
const controls = find('controls');
const status = find('status');
const saveGif = find('save-gif');
const downloadGif = find('download-gif');
const view = canvas.width;
let revision = 0;
let worker;
let raf = 0;
let scene;
let position = 0;
let gifUrl;

function say(message, error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error', error);
}

function fit(context, image, side) {
  const scale = Math.min(side / image.naturalWidth, side / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, side, side);
  context.drawImage(image, (side - width) / 2, (side - height) / 2, width, height);
}

function sample(image) {
  const sampling = document.createElement('canvas');
  sampling.width = sampling.height = SIDE;
  const context = sampling.getContext('2d', {willReadFrequently: true});
  fit(context, image, SIDE);
  const {data} = context.getImageData(0, 0, SIDE, SIDE);
  const colors = new Uint8Array(SIDE * SIDE * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    colors[j] = data[i];
    colors[j + 1] = data[i + 1];
    colors[j + 2] = data[i + 2];
  }
  return colors;
}

function prepareTiles(mapping, colors) {
  const tiles = [];
  for (let target = 0; target < mapping.length; target++) {
    const source = mapping[target];
    const x = source % SIDE;
    const y = Math.floor(source / SIDE);
    const endX = target % SIDE;
    const endY = Math.floor(target / SIDE);
    const rgb = source * 3;
    tiles.push({
      x, y, dx: endX - x, dy: endY - y,
      color: 'rgb(' + colors[rgb] + ',' + colors[rgb + 1] + ',' + colors[rgb + 2] + ')',
    });
  }
  return tiles;
}

function updateProgress(value) {
  position = value;
  progress.value = Math.round(value * 1000);
  percent.value = Math.round(value * 100) + '%';
  stageLabel.textContent = value >= 1 ? '大笑完成' : value <= 0 ? '原图像素' : value > TRANSFORM_END ? '奶蛙大笑中' : '像素重排中';
}

function drawFrame(context, side, current, value) {
  const { tiles, backgroundMask } = current;
  if (value > TRANSFORM_END) {
    drawLaugh(context, side, current, (value - TRANSFORM_END) / (1 - TRANSFORM_END));
    return;
  }
  const stage = value / TRANSFORM_END;
  const travel = Math.min(stage / 0.72, 1);
  const eased = travel * travel * (3 - 2 * travel);
  const size = side / SIDE;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, side, side);
  for (const tile of tiles) {
    context.fillStyle = tile.color;
    const x = Math.round((tile.x + tile.dx * eased) * size);
    const y = Math.round((tile.y + tile.dy * eased) * size);
    context.fillRect(x, y, size, size);
  }
  const fade = Math.max(0, (stage - 0.72) / 0.28);
  if (fade > 0) {
    context.globalAlpha = fade * fade * (3 - 2 * fade);
    context.drawImage(backgroundMask, 0, 0, side, side);
    context.globalAlpha = 1;
  }
}

function render(value) {
  updateProgress(value);
  drawFrame(ctx, view, scene, value);
}

function pause() {
  cancelAnimationFrame(raf);
  raf = 0;
  play.textContent = position >= 1 ? '重播' : '播放';
}

function start() {
  if (position >= 1) render(0);
  play.textContent = '暂停';
  const startTime = performance.now() - position * DURATION;
  function frame(now) {
    render(Math.min(Math.max((now - startTime) / DURATION, 0), 1));
    if (position < 1) raf = requestAnimationFrame(frame);
    else pause();
  }
  raf = requestAnimationFrame(frame);
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

const frogReady = Promise.all([frog.decode(), loadImage('frog-mask.png'), loadImage('laugh-mask.png')]).then(([, mask, sprite]) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = view;
  const context = canvas.getContext('2d', {willReadFrequently: true});
  context.fillStyle = '#000';
  context.fillRect(0, 0, view, view);
  const scale = Math.min(view / mask.naturalWidth, view / mask.naturalHeight);
  const width = mask.naturalWidth * scale;
  const height = mask.naturalHeight * scale;
  context.drawImage(mask, (view - width) / 2, (view - height) / 2, width, height);
  const image = context.getImageData(0, 0, view, view);
  for (let i = 0; i < image.data.length; i += 4) {
    const alpha = 255 - image.data[i];
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
    image.data[i + 3] = alpha;
  }
  context.putImageData(image, 0, 0);
  const poses = [];
  for (let i = 0; i < 25; i++) {
    const pose = document.createElement('canvas');
    pose.width = pose.height = SIDE;
    const context = pose.getContext('2d', {willReadFrequently: true});
    context.drawImage(sprite, 0, i * SIDE, SIDE, SIDE, 0, 0, SIDE, SIDE);
    const image = context.getImageData(0, 0, SIDE, SIDE);
    for (let p = 0; p < image.data.length; p += 4) {
      image.data[p + 3] = image.data[p];
      image.data[p] = image.data[p + 1] = image.data[p + 2] = 255;
    }
    context.putImageData(image, 0, 0);
    poses.push({ canvas: pose, rows: maskRows(context) });
  }
  return { backgroundMask: canvas, poses };
}, () => null);

function maskRows(context) {
  const pixels = context.getImageData(0, 0, SIDE, SIDE).data;
  const rows = [];
  for (let y = 0; y < SIDE; y++) {
    let left = SIDE;
    let right = -1;
    for (let x = 0; x < SIDE; x++) {
      const i = (y * SIDE + x) * 4;
      if (pixels[i] > 128 && pixels[i + 3] > 128) {
        left = Math.min(left, x);
        right = x;
      }
    }
    rows.push(right >= left ? [left, right + 1] : null);
  }
  return rows;
}

function createMotion(tiles, backgroundMask, poses) {
  const source = document.createElement('canvas');
  source.width = source.height = SIDE;
  const context = source.getContext('2d', {willReadFrequently: true});
  for (const tile of tiles) {
    context.fillStyle = tile.color;
    context.fillRect(tile.x + tile.dx, tile.y + tile.dy, 1, 1);
  }
  context.globalCompositeOperation = 'destination-out';
  context.drawImage(backgroundMask, 0, 0, SIDE, SIDE);
  context.globalCompositeOperation = 'source-over';
  const pixels = context.getImageData(0, 0, SIDE, SIDE).data;
  const mask = document.createElement('canvas');
  mask.width = mask.height = SIDE;
  const maskContext = mask.getContext('2d', {willReadFrequently: true});
  const image = maskContext.createImageData(SIDE, SIDE);
  for (let i = 0; i < pixels.length; i += 4) {
    image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
    image.data[i + 3] = pixels[i + 3];
  }
  maskContext.putImageData(image, 0, 0);
  const rows = maskRows(maskContext);
  const work = document.createElement('canvas');
  work.width = work.height = SIDE;
  const blendedMask = document.createElement('canvas');
  blendedMask.width = blendedMask.height = SIDE;
  return { source, rows, poses: [{canvas: mask, rows}, ...poses], work, blendedMask };
}

function drawLaugh(context, side, current, progress) {
  const motion = current.motion;
  const step = Math.min(progress * (motion.poses.length - 1), motion.poses.length - 1);
  const index = Math.floor(step);
  const mix = step - index;
  const first = motion.poses[index];
  const second = motion.poses[Math.min(index + 1, motion.poses.length - 1)];
  const work = motion.work.getContext('2d');
  work.clearRect(0, 0, SIDE, SIDE);
  work.imageSmoothingEnabled = false;

  const sourceTop = motion.rows.findIndex(Boolean);
  const sourceBottom = motion.rows.findLastIndex(Boolean);
  const topA = first.rows.findIndex(Boolean), topB = second.rows.findIndex(Boolean);
  const bottomA = first.rows.findLastIndex(Boolean), bottomB = second.rows.findLastIndex(Boolean);
  const top = topA + (topB - topA) * mix;
  const bottom = bottomA + (bottomB - bottomA) * mix;
  for (let y = Math.max(0, Math.floor(top)); y <= Math.min(SIDE - 1, Math.ceil(bottom)); y++) {
    const fraction = Math.max(0, Math.min(1, (y - top) / Math.max(1, bottom - top)));
    const sourceY = Math.round(sourceTop + fraction * (sourceBottom - sourceTop));
    const yA = Math.round(topA + fraction * (bottomA - topA));
    const yB = Math.round(topB + fraction * (bottomB - topB));
    const sourceRow = motion.rows[sourceY];
    const rowA = first.rows[yA], rowB = second.rows[yB];
    if (!sourceRow || !rowA || !rowB) continue;
    const left = rowA[0] + (rowB[0] - rowA[0]) * mix;
    const right = rowA[1] + (rowB[1] - rowA[1]) * mix;
    work.drawImage(motion.source, sourceRow[0], sourceY, sourceRow[1] - sourceRow[0], 1,
      left, y, right - left, 1);
  }
  const mask = motion.blendedMask.getContext('2d');
  mask.clearRect(0, 0, SIDE, SIDE);
  mask.globalAlpha = 1 - mix;
  mask.drawImage(first.canvas, 0, 0);
  mask.globalCompositeOperation = 'lighter';
  mask.globalAlpha = mix;
  mask.drawImage(second.canvas, 0, 0);
  mask.globalAlpha = 1;
  mask.globalCompositeOperation = 'source-over';
  work.globalCompositeOperation = 'destination-in';
  work.drawImage(motion.blendedMask, 0, 0);
  work.globalCompositeOperation = 'source-over';
  work.globalAlpha = 1;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, side, side);
  context.imageSmoothingEnabled = false;
  context.drawImage(motion.work, 0, 0, side, side);
}

function resetGif() {
  if (gifUrl) URL.revokeObjectURL(gifUrl);
  gifUrl = undefined;
  downloadGif.removeAttribute('href');
  downloadGif.hidden = true;
  saveGif.disabled = false;
  saveGif.textContent = '保存 GIF';
}

async function exportGif() {
  const current = scene;
  if (!current || saveGif.disabled) return;
  resetGif();
  saveGif.disabled = true;
  saveGif.textContent = '正在生成 GIF…';
  const frame = document.createElement('canvas');
  frame.width = frame.height = GIF_SIZE;
  const context = frame.getContext('2d', {alpha: false, willReadFrequently: true});
  // Include the white canvas revealed between moving tiles in the palette.
  const colors = new Uint8Array(current.colors.length + 3).fill(255);
  colors.set(current.colors);
  try {
    const palette = buildPalette(colors, 255);
    palette.set([255, 255, 255], 255 * 3);
    const encoder = new GifEncoder(GIF_SIZE, GIF_SIZE, palette);
    const steps = Math.round(DURATION / (GIF_FRAME_DELAY * 10));
    for (let index = 0; index <= steps; index++) {
      if (index % 4 === 0) await new Promise(resolve => setTimeout(resolve, 0));
      if (current !== scene) return;
      drawFrame(context, GIF_SIZE, current, index / steps);
      const {data} = context.getImageData(0, 0, GIF_SIZE, GIF_SIZE);
      encoder.addFrame(data, index === steps ? 120 : GIF_FRAME_DELAY);
    }
    gifUrl = URL.createObjectURL(new Blob([encoder.finish()], {type: 'image/gif'}));
    downloadGif.href = gifUrl;
    downloadGif.hidden = false;
    downloadGif.click();
  } catch {
    say('GIF 生成失败，请重试。', true);
  } finally {
    if (current === scene) {
      saveGif.disabled = false;
      saveGif.textContent = '保存 GIF';
    }
  }
}

async function transform(file) {
  const job = ++revision;
  worker?.terminate();
  worker = null;
  pause();
  scene = null;
  resetGif();
  controls.hidden = true;
  canvas.hidden = true;
  frog.hidden = false;
  stage.classList.remove('has-image');
  stageLabel.textContent = '目标 · 奶蛙';
  say('正在读取照片…');

  const url = URL.createObjectURL(file);
  try {
    const [image, frogAssets] = await Promise.all([loadImage(url), frogReady]);
    if (job !== revision) return;
    if (!frogAssets) {
      say('奶蛙图加载失败，请刷新页面后重试。', true);
      return;
    }
    const source = sample(image);
    const target = sample(frog);
    fit(ctx, image, view);
    stage.classList.add('has-image');
    canvas.hidden = false;
    frog.hidden = true;
    updateProgress(0);
    say('正在匹配像素…');

    const jobWorker = new Worker('worker.js');
    worker = jobWorker;
    const fail = () => {
      if (job !== revision) return;
      jobWorker.terminate();
      worker = null;
      say('像素重排失败，请重新选择照片。', true);
    };
    jobWorker.onerror = fail;
    jobWorker.onmessage = ({data}) => {
      if (job !== revision) return;
      if (data.type === 'error') {
        fail();
      } else if (data.type === 'progress') {
        const amount = Math.min(Math.floor(data.value * 100), 99);
        say('正在匹配像素… ' + amount + '%');
      } else if (data.type === 'done') {
        jobWorker.terminate();
        worker = null;
        const tiles = prepareTiles(data.assignments, source);
        scene = {
          colors: source, tiles, backgroundMask: frogAssets.backgroundMask,
          motion: createMotion(tiles, frogAssets.backgroundMask, frogAssets.poses),
        };
        controls.hidden = false;
        choose.innerHTML = '<span aria-hidden="true">＋</span> 换张照片';
        say('');
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
          render(1);
          pause();
        } else {
          start();
        }
      }
    };
    jobWorker.postMessage({
      sidelen: SIDE, source, target,
      weights: new Uint8Array(SIDE * SIDE).fill(255), proximity: 10,
    }, [target.buffer]);
  } catch {
    if (job === revision) say('无法处理这张照片，请试试 JPG、PNG 或 WebP。', true);
  } finally {
    URL.revokeObjectURL(url);
  }
}

choose.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  if (file) transform(file);
  fileInput.value = '';
});
play.addEventListener('click', () => {
  if (raf) pause();
  else if (scene) start();
});
saveGif.addEventListener('click', exportGif);
progress.addEventListener('input', () => {
  if (!scene) return;
  pause();
  render(Number(progress.value) / 1000);
  play.textContent = position >= 1 ? '重播' : '播放';
});

find('share').addEventListener('click', async () => {
  const url = document.querySelector('meta[property="og:url"]').content;
  const button = find('share');
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = '已复制，去微信粘贴';
    setTimeout(() => { button.textContent = '复制分享链接 ↗'; }, 2500);
  } catch {
    window.prompt('复制这个链接，发到微信', url);
  }
});

