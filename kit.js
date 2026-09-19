// Shared parts of the browser demos: the clock, the controls, and small drawings of displays and logs.
// A simulator (sims/*.js) holds the rules of one sketch and never touches the page itself.
import font from './font5x7.js';

export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
/** Moves value towards target. rate is per second, so the result does not depend on the step size. */
export const approach = (value, target, rate, dt) => target + (value - target) * Math.exp(-rate * dt);
export const hhmm = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`;

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name in node && name !== 'list') node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

// ---------- Displays ----------
function glyph(char, column) {
  const code = char.charCodeAt(0);
  if (code === 176) return [0x00, 0x07, 0x05, 0x07, 0x00][column];
  const index = code < 32 || code > 126 ? 31 : code - 32;
  return parseInt(font.slice(index * 10 + column * 2, index * 10 + column * 2 + 2), 16);
}

/** A 16x2 character display. Call the result with two lines of text. */
export function lcd(parent) {
  const DOT = 5, CELL_W = 6 * DOT, CELL_H = 9 * DOT, PAD = 20;
  const canvas = el('canvas', { width: 16 * CELL_W + PAD * 2, height: 2 * CELL_H + PAD * 2, className: 'lcd' });
  canvas.setAttribute('role', 'img');
  parent.append(canvas);
  const g = canvas.getContext('2d');
  let shown = null;
  return (top, bottom) => {
    const text = top.slice(0, 16).padEnd(16) + bottom.slice(0, 16).padEnd(16);
    if (text === shown) return;
    shown = text;
    canvas.setAttribute('aria-label', `Display: ${top.trim()}. ${bottom.trim()}`);
    g.fillStyle = '#a7c04a';
    g.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 32; i++) {
      const x = PAD + (i % 16) * CELL_W, y = PAD + Math.floor(i / 16) * CELL_H;
      for (let column = 0; column < 5; column++) {
        const bits = glyph(text[i], column);
        for (let row = 0; row < 8; row++) {
          g.fillStyle = bits >> row & 1 ? '#1c2608' : '#9db643';
          g.fillRect(x + column * DOT, y + row * DOT, DOT - 1, DOT - 1);
        }
      }
    }
  };
}

/** A 128x64 pixel display. The callback draws with text(x, y, words, size, inverted) and fill(). */
export function oled(parent) {
  const SCALE = 4;
  const canvas = el('canvas', { width: 128 * SCALE, height: 64 * SCALE, className: 'oled' });
  canvas.setAttribute('role', 'img');
  parent.append(canvas);
  const g = canvas.getContext('2d');
  let shown = null;
  return (lines, inverted = false) => {
    const key = JSON.stringify([lines, inverted]);
    if (key === shown) return;
    shown = key;
    canvas.setAttribute('aria-label', lines.length ? `Screen: ${lines.map((line) => line[2]).join('. ')}` : 'Screen off');
    const light = '#dcefff', dark = '#05070a';
    g.fillStyle = inverted ? light : dark;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = inverted ? dark : light;
    for (const [x, y, words, size = 1] of lines)
      [...words].forEach((char, i) => {
        for (let column = 0; column < 5; column++) {
          const bits = glyph(char, column);
          for (let row = 0; row < 8; row++)
            if (bits >> row & 1) g.fillRect((x + i * 6 * size + column * size) * SCALE, (y + row * size) * SCALE, size * SCALE, size * SCALE);
        }
      });
  };
}

/** The Serial Monitor. Returns a function that adds a line. */
export function serial(parent, { title = 'Serial Monitor', keep = 80 } = {}) {
  const lines = el('div', { className: 'serial-lines', role: 'log', tabIndex: 0, ariaLabel: title });
  parent.append(el('div', { className: 'serial' }, el('p', { className: 'serial-title' }, title), lines));
  return (text) => {
    const atEnd = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 40;
    lines.append(el('div', {}, text || '\u00a0'));
    while (lines.childElementCount > keep) lines.firstChild.remove();
    if (atEnd) lines.scrollTop = lines.scrollHeight;
  };
}

/** A row of lamps. Returns a function that takes [[label, on], ...]. */
export function lamps(parent, className = 'lamps') {
  const list = el('ul', { className });
  parent.append(list);
  let shown = '';
  return (items) => {
    const key = JSON.stringify(items);
    if (key === shown) return;
    shown = key;
    list.replaceChildren(...items.map(([label, on, colour]) => {
      if (typeof on === 'string') return el('li', { className: 'word' }, el('span', {}, label), el('b', {}, on));
      const lamp = el('i', { className: on ? 'lamp on' : 'lamp' });
      if (colour) lamp.style.setProperty('--lamp', colour);
      return el('li', {}, lamp, el('span', {}, label), el('b', {}, on ? 'on' : 'off'));
    }));
  };
}

/** A canvas in world units, seen from above. draw(g) runs with the origin at the top left. */
export function floor(parent, width, height, label) {
  const canvas = el('canvas', { className: 'floor' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  canvas.style.aspectRatio = `${width} / ${height}`;
  parent.append(canvas);
  const g = canvas.getContext('2d');
  return {
    canvas,
    draw(paint) {
      const ratio = Math.min(2, window.devicePixelRatio || 1), wanted = Math.round(canvas.clientWidth * ratio);
      if (wanted && canvas.width !== wanted) {
        canvas.width = wanted;
        canvas.height = Math.round(wanted * height / width);
      }
      const scale = canvas.width / width;
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, width, height);
      paint(g);
    },
    toWorld(event) {
      const box = canvas.getBoundingClientRect();
      return [(event.clientX - box.left) / box.width * width, (event.clientY - box.top) / box.height * height];
    },
  };
}

/** A small car seen from above. angle 0 points up. wheels are -1 to 1. */
export function drawCar(g, { x, y, angle }, { size = 1, left = 0, right = 0, sensors } = {}) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(size, size);
  g.fillStyle = '#121317';
  const spin = (power, side) => {
    for (const wheelY of [-6, 6]) {
      g.fillStyle = '#121317';
      g.fillRect(side * 7.4 - 1.4, wheelY - 3, 2.8, 6);
      if (power) {
        g.fillStyle = power > 0 ? '#3f8f5f' : '#c8553d';
        g.fillRect(side * 7.4 - 0.5, wheelY - 2, 1, 4);
      }
    }
  };
  spin(left, -1);
  spin(right, 1);
  g.fillStyle = '#fff';
  g.strokeStyle = '#121317';
  g.lineWidth = 0.9;
  g.beginPath();
  g.roundRect(-5.6, -9.5, 11.2, 19, 2.4);
  g.fill();
  g.stroke();
  g.fillStyle = '#121317';
  g.beginPath();
  g.moveTo(0, -6.6);
  g.lineTo(2.4, -2.6);
  g.lineTo(-2.4, -2.6);
  g.fill();
  if (sensors) for (const [sx, sy, active] of sensors) {
    g.fillStyle = active ? '#c8553d' : '#9aa0a6';
    g.beginPath();
    g.arc(sx, sy, 1.3, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Moves a two-wheeled car. Speeds are in cm per second, track is the distance between the wheels. */
export function moveCar(car, left, right, dt, track = 15) {
  car.angle += (left - right) / track * dt;
  const forward = (left + right) / 2 * dt;
  car.x += Math.sin(car.angle) * forward;
  car.y -= Math.cos(car.angle) * forward;
}

// ---------- Controls ----------
function buildControls(root, sim, state, values, act) {
  for (const item of sim.controls) {
    if (item.type === 'range') {
      const output = el('output', {});
      const show = (value) => { output.textContent = item.show ? item.show(value) : `${value}${item.unit ? (item.unit[0] === '%' ? '' : ' ') + item.unit : ''}`; };
      const input = el('input', { type: 'range', min: item.min, max: item.max, step: item.step || 1 });
      input.value = item.value;
      input.oninput = () => { values[item.id] = Number(input.value); show(values[item.id]); };
      show(item.value);
      root.append(el('label', { className: 'control range' }, el('span', {}, item.label), output, input));
    } else if (item.type === 'switch') {
      const input = el('input', { type: 'checkbox', checked: item.value, role: 'switch' });
      input.onchange = () => { values[item.id] = input.checked; };
      root.append(el('label', { className: 'control switch' }, el('span', {}, item.label), input));
    } else if (item.type === 'choice') {
      const group = el('div', { className: 'choices', role: 'group', ariaLabel: item.label });
      for (const [value, label] of item.options) {
        const button = el('button', { type: 'button', className: 'chip' }, label);
        button.setAttribute('aria-pressed', value === item.value);
        button.onclick = () => {
          values[item.id] = value;
          for (const other of group.children) other.setAttribute('aria-pressed', other === button);
          act(item.id, value);
        };
        group.append(button);
      }
      root.append(el('div', { className: 'control' }, el('span', {}, item.label), group));
    } else if (item.type === 'buttons') {
      const group = el('div', { className: 'choices', role: 'group', ariaLabel: item.label });
      for (const [value, label] of item.items) {
        const button = el('button', { type: 'button', className: 'chip' }, label);
        if (item.hold) {
          // Held buttons repeat, as the phone apps for these cars do.
          let timer;
          const stop = () => { clearInterval(timer); timer = null; if (item.release) act(item.id, item.release); };
          button.onpointerdown = (event) => { event.preventDefault(); button.setPointerCapture(event.pointerId); act(item.id, value); timer = setInterval(() => act(item.id, value), 150); };
          button.onpointerup = button.onpointercancel = () => timer && stop();
          button.onkeydown = (event) => { if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); act(item.id, value); } };
          button.onkeyup = () => item.release && act(item.id, item.release);
        } else button.onclick = () => act(item.id, value);
        group.append(button);
      }
      root.append(el('div', { className: 'control' }, el('span', {}, item.label), group));
    } else if (item.type === 'text') {
      const input = el('input', { type: 'text', value: item.value || '', autocomplete: 'off', maxLength: 47 });
      const form = el('form', { className: 'control text' }, el('label', {}, el('span', {}, item.label), input), el('button', { className: 'pill dark' }, item.button));
      form.onsubmit = (event) => { event.preventDefault(); act(item.id, input.value); };
      root.append(form);
      if (item.examples) {
        const group = el('div', { className: 'choices' });
        for (const example of item.examples) {
          const button = el('button', { type: 'button', className: 'chip' }, example);
          button.onclick = () => { input.value = example; act(item.id, example); };
          group.append(button);
        }
        root.append(group);
      }
    } else if (item.type === 'colour') {
      const input = el('input', { type: 'color', value: item.value });
      input.oninput = () => { values[item.id] = input.value; };
      const group = el('div', { className: 'swatches' });
      for (const [name, value] of item.options) {
        const button = el('button', { type: 'button', title: name, ariaLabel: name });
        button.style.background = value;
        button.onclick = () => { input.value = values[item.id] = value; };
        group.append(button);
      }
      root.append(el('div', { className: 'control' }, el('label', { className: 'colour' }, el('span', {}, item.label), input), group));
    }
  }
}

// ---------- Running a simulator ----------
export function run(sim) {
  const values = Object.fromEntries(sim.controls.filter((item) => 'value' in item).map((item) => [item.id, item.value]));
  const state = sim.create(values);
  let now = 0;
  let paused = Boolean(sim.moving && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const act = (id, value) => sim.act?.[id]?.(state, values, value, now);

  const advance = (realMs) => {
    const speed = typeof sim.speed === 'function' ? sim.speed(values) : sim.speed || 1;
    const longest = sim.longestStep || 250;
    for (let left = realMs * speed; left > 0; left -= longest) {
      const part = Math.min(left, longest);
      now += part;
      sim.step?.(state, values, part / 1000, now);
    }
  };

  // The real page of the board runs in a frame and sends its requests here.
  window.boardRequest = (method, path, form) => {
    const answer = (method === 'POST' ? sim.post : sim.get)?.[path]?.(state, values, form, now);
    if (answer === undefined) return [404, 'Not found.'];
    return Array.isArray(answer) && typeof answer[0] === 'number' ? answer : [200, answer];
  };
  window.boardDownload = (path) => {
    const [name, text] = sim.download[path](state, values, now);
    const link = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv' })), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  buildControls(document.getElementById('controls'), sim, state, values, act);
  const stage = document.getElementById('stage');
  const draw = stage && sim.mount ? sim.mount(stage, { lcd, oled, serial, lamps, floor, el }, state, values, act) : null;
  const showOutputs = sim.outputs && lamps(document.getElementById('outputs'));

  const pause = document.getElementById('pause');
  const showPause = () => { pause.textContent = paused ? 'Start' : 'Pause'; };
  pause.hidden = !sim.step; // nothing to pause when the demo only answers
  pause.onclick = () => { paused = !paused; showPause(); };
  showPause();

  // The frame is as tall as the page inside it, up to the limit in the stylesheet.
  const frameOfDevice = document.querySelector('.device iframe');
  const fit = () => {
    const inside = frameOfDevice.contentDocument?.querySelector('main');
    if (inside) frameOfDevice.style.height = `${Math.max(300, inside.getBoundingClientRect().bottom + frameOfDevice.contentWindow.scrollY + 4)}px`;
  };
  if (frameOfDevice) setInterval(fit, 500);

  let last = performance.now();
  const frame = (time) => {
    if (!paused) advance(Math.min(200, time - last));
    last = time;
    draw?.(now);
    showOutputs?.(sim.outputs(state, values, now));
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
