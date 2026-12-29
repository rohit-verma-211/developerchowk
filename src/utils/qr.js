// Compact QR Code encoder: byte mode, error correction level M, versions 1–10 (up to 213 bytes).
const VERSIONS = [ // [ec bytes per block, blocks A, data per block A, blocks B, data per block B]
  [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44],
];
const ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const mul = (a, b) => {
  let r = 0;
  for (let i = 7; i >= 0; i--) {
    r = (r << 1) ^ ((r >>> 7) * 0x11d);
    r ^= ((b >>> i) & 1) * a;
  }
  return r;
};
function reedSolomon(data, degree) {
  const gen = new Array(degree).fill(0);
  gen[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) gen[j] = mul(gen[j], root) ^ (j + 1 < degree ? gen[j + 1] : 0);
    root = mul(root, 2);
  }
  const rem = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem.shift();
    rem.push(0);
    gen.forEach((g, i) => { rem[i] ^= mul(g, factor); });
  }
  return rem;
}

function codewords(bytes) {
  const index = VERSIONS.findIndex(([, a, da, b = 0, db = 0], i) => (4 + (i < 9 ? 8 : 16) + bytes.length * 8) <= (a * da + b * db) * 8);
  if (index < 0) throw new Error('Text is too long for a QR code');
  const [ec, a, da, b = 0, db = 0] = VERSIONS[index];
  const capacity = a * da + b * db;
  const bits = [];
  const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  push(4, 4);
  push(bytes.length, index < 9 ? 8 : 16);
  bytes.forEach((v) => push(v, 8));
  push(0, Math.min(4, capacity * 8 - bits.length));
  push(0, (8 - (bits.length % 8)) % 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0; data.length < capacity; pad++) data.push(pad % 2 ? 17 : 236);

  const blocks = [];
  let at = 0;
  for (let i = 0; i < a + b; i++) {
    const length = i < a ? da : db;
    const block = data.slice(at, (at += length));
    blocks.push({ data: block, ec: reedSolomon(block, ec) });
  }
  const out = [];
  for (let i = 0; i < Math.max(da, db); i++) blocks.forEach((bl) => i < bl.data.length && out.push(bl.data[i]));
  for (let i = 0; i < ec; i++) blocks.forEach((bl) => out.push(bl.ec[i]));
  return { version: index + 1, out };
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function penalty(m) {
  const n = m.length;
  let score = 0, dark = 0;
  for (let y = 0; y < n; y++) {
    for (const line of [m[y], m.map((row) => row[y])]) {
      let run = 1;
      for (let i = 1; i <= n; i++) {
        if (i < n && line[i] === line[i - 1]) run++;
        else { if (run >= 5) score += run - 2; run = 1; }
      }
      const s = line.map(Number).join('');
      score += 40 * (s.split('10111010000').length + s.split('00001011101').length - 2);
    }
    for (let x = 0; x < n; x++) {
      if (m[y][x]) dark++;
      if (x < n - 1 && y < n - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3;
    }
  }
  return score + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
}

/** Returns a square matrix of booleans (true = dark). */
export function qrMatrix(text) {
  const { version, out } = codewords([...new TextEncoder().encode(text)]);
  const size = version * 4 + 17;
  const base = Array.from({ length: size }, () => new Array(size).fill(false));
  const fixed = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, v) => {
    if (x >= 0 && y >= 0 && x < size && y < size) { base[y][x] = Boolean(v); fixed[y][x] = true; }
  };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  }
  const pos = ALIGN[version - 1];
  pos.forEach((cx, i) => pos.forEach((cy, j) => {
    const last = pos.length - 1;
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const format = (mask) => {
    let rem = mask;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((mask << 10) | rem) ^ 0x5412;
    const bit = (i) => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, 1);
  };
  format(0);
  if (version >= 7) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, (bits >>> i) & 1); set(b, a, (bits >>> i) & 1);
    }
  }
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j;
      const y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
      if (!fixed[y][x] && k < out.length * 8) { base[y][x] = Boolean((out[k >>> 3] >>> (7 - (k & 7))) & 1); k++; }
    }
  }
  let best;
  MASKS.forEach((mask, i) => {
    format(i);
    const m = base.map((row, y) => row.map((v, x) => (!fixed[y][x] && mask(x, y) ? !v : v)));
    const score = penalty(m);
    if (!best || score < best.score) best = { m, score };
  });
  return best.m;
}
