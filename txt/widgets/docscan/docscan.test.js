// node txt/widgets/docscan/docscan.test.js — finding pages in made-up photos, straightening, cleaning, the PDF.
const M = require('./docscan.js');
const { execFileSync } = require('child_process');
let right = 0;
const t0 = Date.now();
function test(name, fn) { try { fn(); right++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + (e && e.stack || e).toString().split('\n').slice(0, 3).join('\n     ')); process.exitCode = 1; } }
const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((what || '') + ' ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); };
const ok = (v, what) => { if (!v) throw new Error(what || 'not true'); };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---- a made-up photo: a sheet of paper in perspective on a table ------------------------------------
function inv3(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
function photo(o) {
  const r = rng(o.seed || 1), w = o.w || 1200, h = o.h || 900, px = new Uint8ClampedArray(w * h * 4);
  const Mq = M.squareToQuad(o.corners), F = inv3([Mq[0], Mq[1], Mq[2], Mq[3], Mq[4], Mq[5], Mq[6], Mq[7], 1]);
  const lines = []; for (let k = 0; k < 26; k++) lines.push([0.1 + r() * 0.05, 0.08 + k * 0.032, 0.35 + r() * 0.5]);   // text lines (u from, v, u to)
  const paper = (u, v) => {
    if (o.text !== false) for (const [a, vv, b] of lines) if (v > vv && v < vv + 0.012 && u > a && u < b && ((u * 97 | 0) % 7)) return o.ink || 40;
    if (o.box && u > 0.55 && u < 0.85 && v > 0.62 && v < 0.82) return 90;   // a picture on the page
    return o.paper || 238;
  };
  const bg = (x, y) => (o.bg || 80) + 18 * Math.sin(x * 0.05 + Math.sin(y * 0.013) * 3) + (o.stripes ? ((y / 37 | 0) % 2) * 25 : 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0;
    for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
      const X = x + 0.25 + sx * 0.5, Y = y + 0.25 + sy * 0.5, z = F[6] * X + F[7] * Y + F[8], u = (F[0] * X + F[1] * Y + F[2]) / z, v = (F[3] * X + F[4] * Y + F[5]) / z;
      s += u >= 0 && u <= 1 && v >= 0 && v <= 1 ? paper(u, v) : bg(X, Y);
    }
    const shade = 1 - (o.shadow || 0) * Math.max(0, (x / w + y / h) - 0.6), n = (r() - 0.5) * (o.noise || 8), v = s / 4 * shade + n, i = (y * w + x) * 4;
    px[i] = v * (o.warm ? 1.04 : 1); px[i + 1] = v; px[i + 2] = v * (o.warm ? 0.9 : 1); px[i + 3] = 255;
  }
  if (o.clutter) for (const [x0, y0, x1, y1, c] of o.clutter) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; px[i] = px[i + 1] = px[i + 2] = c; }
  return { px, w, h };
}
const off = (a, b, w, h) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]))) / Math.max(w, h);

test('the corners of a plain page, straight on', () => {
  const c = [[200, 120], [1000, 120], [1000, 800], [200, 800]], p = photo({ corners: c });
  const f = M.findPage(p.px, p.w, p.h); ok(f.found, 'found'); ok(off(f.corners, c, p.w, p.h) < 0.01, 'within 1 %: ' + JSON.stringify(f.corners));
});

const CASES = [];
{
  const r = rng(42);
  for (let k = 0; k < 24; k++) {
    const w = k % 3 ? 1200 : 900, h = k % 3 ? 900 : 1200, cx = w / 2 + (r() - 0.5) * w * 0.12, cy = h / 2 + (r() - 0.5) * h * 0.12;
    const pw = (0.45 + r() * 0.25) * Math.min(w, h), ph = pw * (1.2 + r() * 0.25), rot = (r() - 0.5) * 0.7, persp = (r() - 0.5) * 0.35;
    const raw = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
      const x = sx * pw / 2 * (1 + (sy < 0 ? persp : -persp) * 0.6), y = sy * ph / 2;
      return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
    });
    const kind = k % 6;
    if (raw.some(([x, y]) => x < w * 0.02 || y < h * 0.02 || x > w * 0.98 || y > h * 0.98)) { k--; continue; }   // people frame the whole page
    CASES.push({ corners: M.order4(raw), w, h, seed: 100 + k, bg: [70, 110, 40, 175, 95, 130][kind], paper: [238, 240, 230, 228, 245, 236][kind], stripes: kind === 2, shadow: [0, 0.35, 0.2, 0.25, 0.5, 0][kind], noise: [8, 12, 6, 10, 14, 8][kind], warm: kind === 3, box: k % 4 === 1,
      clutter: kind === 5 ? [[0, h - 60, w, h - 40, 30]] : null });
  }
}
// how far a point is outside the page (less than 0: inside)
const outside = (q, c) => Math.max(...c.map((a, i) => { const b = c[(i + 1) % 4]; return ((b[1] - a[1]) * (q[0] - a[0]) - (b[0] - a[0]) * (q[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]); }));
test('24 photos in perspective, turned, shaded, on all sorts of tables: corners within half a percent, and nothing of the table comes along', () => {
  let bad = [], worst = 0;
  for (const C of CASES.concat({ corners: CASES[1].corners, w: 1200, h: 900, seed: 7, paper: 60, ink: 190, bg: 200 })) {      // (the last one: a dark page on a light table)
    const p = photo(C), f = M.findPage(p.px, p.w, p.h), e = off(f.corners, C.corners, p.w, p.h), o = Math.max(...f.corners.map(q => outside(q, C.corners))); worst = Math.max(worst, f.found ? e : 0);
    if (!f.found || e > 0.005 || o > 0) bad.push(C.seed + ':' + (f.found ? (e * 100).toFixed(1) + '%, ' + o.toFixed(1) + ' px outside' : 'not found'));
  }
  console.log('     worst ' + (worst * 100).toFixed(2) + ' %');
  ok(bad.length === 0, bad.join(', '));
});
test('no page in the picture: nearly all of it, and said so', () => {
  const r = rng(5), w = 800, h = 600, px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = 120 + (r() - 0.5) * 40; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
  const f = M.findPage(px, w, h); ok(!f.found, 'not found'); ok(off(f.corners, [[24, 18], [776, 18], [776, 582], [24, 582]], w, h) < 0.001, 'the whole picture');
  const p = photo({ corners: [[-40, -40], [1240, -40], [1240, 940], [-40, 940]] });   // the page fills it all
  const g = M.findPage(p.px, p.w, p.h); ok(g.corners[0][0] < 60 && g.corners[2][0] > 1140, 'the page that fills the picture: the whole of it');
});

test('straightening: points of the page come back where they belong', () => {
  const c = [[230, 140], [1010, 90], [1080, 830], [160, 760]], p = photo({ corners: c, text: false, box: true, noise: 0 });
  const r = M.render(p.px, p.w, p.h, c, { look: 'original', max: 800 });
  ok(Math.max(r.w, r.h) === 800, 'at most 800 px: ' + r.w + '×' + r.h);
  const at = (u, v) => r.data[((Math.round(v * r.h) * r.w) + Math.round(u * r.w)) * 4];
  ok(Math.abs(at(0.7, 0.72) - 90) < 6, 'inside the picture: ' + at(0.7, 0.72)); ok(Math.abs(at(0.45, 0.72) - 238) < 6, 'beside it: paper');
  ok(Math.abs(at(0.56, 0.72) - 90) < 8 && Math.abs(at(0.54, 0.72) - 238) < 8, 'its edge where it should be');
  const q = M.mapUV(M.squareToQuad(c), 1, 1); ok(Math.hypot(q[0] - 1080, q[1] - 830) < 1e-6, 'the map ends in the corner');
});
test('A4 and Letter shapes are kept', () => {
  eq(M.outSize([[0, 0], [1000, 0], [1000, 1414], [0, 1414]], 1414), { w: 1000, h: 1414 }); eq(M.outSize([[0, 0], [1000, 0], [1000, 1400], [0, 1400]], 707), { w: 500, h: 707 });
  ok(M.outSize([[0, 0], [100, 0], [100, 141], [0, 141]], 2200).w === 125, 'a small photo is not blown up');
  const s = M.outSize([[0, 0], [850, 0], [850, 1120], [0, 1120]], 1100); ok(Math.abs(s.h / s.w - 11 / 8.5) < 0.01, 'Letter: ' + JSON.stringify(s));
  const t = M.outSize([[0, 0], [1000, 0], [1000, 500], [0, 500]], 2200); ok(Math.abs(t.w / t.h - 2) < 0.01, 'other shapes as they are');
});
test('the looks: white paper through the shadow, ink stays ink, colors stay', () => {
  const W = 400, H = 300, px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const light = 1 - 0.55 * x / W, ink = (y % 30 < 5 && x % 50 < 35), red = x > 300 && x < 360 && y > 200 && y < 260, i = (y * W + x) * 4;
    const base = ink ? 45 : 230; px[i] = (red ? 200 : base) * light; px[i + 1] = (red ? 40 : base) * light; px[i + 2] = (red ? 40 : base) * light; px[i + 3] = 255;
  }
  const lum = (d, x, y) => { const i = (y * W + x) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
  for (const look of ['bw', 'gray', 'color']) {
    const d = new Uint8ClampedArray(px), P = M.paperLight(d, W, H); M.lookRows(d, W, H, look, P, 0, H);
    ok(lum(d, 20, 15) > 245 && lum(d, 380, 15) > 240, look + ': paper white on both sides: ' + lum(d, 20, 15).toFixed(0) + ', ' + lum(d, 380, 15).toFixed(0));
    ok(lum(d, 20, 2) < 60 && lum(d, 270, 2) < 70, look + ': ink dark in the light and in the shadow: ' + lum(d, 20, 2).toFixed(0) + ', ' + lum(d, 270, 2).toFixed(0));
    if (look === 'color') { const i = (230 * W + 330) * 4; ok(d[i] > d[i + 1] + 80, 'red stays red'); }
    if (look === 'color') {   // yellowed paper comes out white
      const y = new Uint8ClampedArray(px); for (let k = 0; k < y.length; k += 4) { y[k + 2] *= 0.82; y[k] = Math.min(255, y[k] * 1.03); }
      const Q = M.paperLight(y, W, H); M.lookRows(y, W, H, 'color', Q, 0, H); const i = (15 * W + 200) * 4; ok(Math.abs(y[i] - y[i + 2]) < 8 && y[i + 1] > 240, 'a warm paper turned white: ' + [y[i], y[i + 1], y[i + 2]]);
    }
    if (look !== 'color') { const i = (230 * W + 330) * 4; ok(d[i] === d[i + 1] && d[i + 1] === d[i + 2], look + ': no color'); }
  }
});
test('turned a quarter, two, three', () => {
  const px = new Uint8ClampedArray([1, 0, 0, 255, 2, 0, 0, 255, 3, 0, 0, 255, 4, 0, 0, 255, 5, 0, 0, 255, 6, 0, 0, 255]);   // 3 × 2
  const a = M.turn(px, 3, 2, 1); eq([a.w, a.h, ...[0, 1, 2, 3, 4, 5].map(i => a.data[i * 4])], [2, 3, 4, 1, 5, 2, 6, 3]);
  const b = M.turn(px, 3, 2, 2); eq([...[0, 1, 2, 3, 4, 5].map(i => b.data[i * 4])], [6, 5, 4, 3, 2, 1]);
  const c = M.turn(px, 3, 2, 3); eq([c.w, c.h, ...[0, 1, 2, 3, 4, 5].map(i => c.data[i * 4])], [2, 3, 3, 6, 2, 5, 1, 4]);
});

// ---- the PDF -------------------------------------------------------------------------------------
// (nothing is written to disk: the pictures come from ImageMagick's output, the PDF goes to the readers' input)
function jpeg(w, h, gray) { return new Uint8Array(execFileSync('convert', ['-size', w + 'x' + h, gray ? 'gradient:white-black' : 'gradient:red-blue', '-quality', '80'].concat(gray ? ['-colorspace', 'Gray'] : []).concat(['jpg:-']), { maxBuffer: 1 << 26 })); }
let have = true; try { execFileSync('convert', ['-version']); } catch (e) { have = false; }
test('the size of a JPEG from its header', () => {
  if (!have) return console.log('     (no ImageMagick here: skipped)');
  eq(M.jpegSize(jpeg(320, 200)), { h: 200, w: 320, gray: false }); eq(M.jpegSize(jpeg(90, 140, true)), { h: 140, w: 90, gray: true }); eq(M.jpegSize(new Uint8Array([1, 2, 3])), null);
});
test('the PDF: its parts where its table says, pages the right size, a viewer reads it', () => {
  if (!have) return console.log('     (no ImageMagick here: skipped)');
  const pages = [{ jpeg: jpeg(1000, 1414) }, { jpeg: jpeg(1414, 1000) }, { jpeg: jpeg(600, 800, true) }];
  const b = M.pdf(pages, { title: 'Scan Dec 29 — café (2)', size: 'a4', date: new Date(Date.UTC(2026, 11, 29, 10, 0, 0)) });
  const s = Buffer.from(b).toString('latin1');
  ok(s.startsWith('%PDF-1.4\n') && s.endsWith('%%EOF\n'), 'start and end');
  const sx = +s.match(/startxref\n(\d+)\n%%EOF\n$/)[1]; ok(s.slice(sx, sx + 5) === 'xref\n', 'startxref points at the table');
  const rows = s.slice(sx).split('\n'), n = +rows[1].split(' ')[1]; eq(n, 13, 'objects');
  for (let i = 1; i < n; i++) { const o = +rows[2 + i].slice(0, 10); ok(s.slice(o).startsWith(i + ' 0 obj\n'), 'object ' + i + ' at ' + o); ok(rows[2 + i].length === 19, 'a row of 20 bytes'); }
  for (const m of s.matchAll(/\/Length (\d+) >>\nstream\n/g)) { const at = m.index + m[0].length, L = +m[1]; ok(s.slice(at + L, at + L + 10) === '\nendstream', 'the stream is as long as it says'); }
  ok(/\/Title <FEFF0053/.test(s), 'a title with é in UTF-16');
  ok(/\/ColorSpace \/DeviceGray/.test(s), 'a gray page is gray');
  // pdfinfo wants a file: only where a folder for it is given (DOCSCAN_TMP=…)
  if (process.env.DOCSCAN_TMP) try {
    const f = require('path').join(process.env.DOCSCAN_TMP, 'test.pdf'); require('fs').writeFileSync(f, b);
    const info = execFileSync('pdfinfo', [f], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
    ok(/Pages:\s+3/.test(info) && /Page size:\s+595\.28 x 841\.89/.test(info) && /café/.test(info), info);
    const sizes = execFileSync('pdfinfo', ['-f', '1', '-l', '3', f]).toString().match(/Page\s+\d size:[^\n]+/g).join(' | ');
    ok(/Page\s+2 size:\s+841\.89 x 595\.28/.test(sizes), 'a wide page lies on its side: ' + sizes);
  } catch (e) { if (e.code === 'ENOENT') console.log('     (no pdfinfo here)'); else throw e; }
  else console.log('     (pdfinfo left out: no DOCSCAN_TMP folder given)');
  try {
    const py = execFileSync('python3', ['-c', 'import sys,io,pypdf; r=pypdf.PdfReader(io.BytesIO(sys.stdin.buffer.read()), strict=True); print(len(r.pages), [p.images[0].image.size for p in r.pages])'], { input: Buffer.from(b), stdio: ['pipe', 'pipe', 'pipe'] }).toString().trim();
    eq(py, '3 [(1000, 1414), (1414, 1000), (600, 800)]', 'pypdf, strict');
  } catch (e) { if (/No module|ENOENT/.test(String(e.stderr || e.message))) console.log('     (no pypdf here)'); else throw e; }
  const L = M.pdf([{ jpeg: jpeg(850, 1100) }], { size: 'letter' }), F = M.pdf([{ jpeg: jpeg(400, 300) }], { size: 'fit' });
  ok(/MediaBox \[0 0 612 792\]/.test(Buffer.from(L).toString('latin1')), 'Letter'); ok(/MediaBox \[0 0 144 108\]/.test(Buffer.from(F).toString('latin1')), 'fit: the picture at 200 dpi');
  let threw = false; try { M.pdf([{ jpeg: new Uint8Array(10) }]); } catch (e) { threw = true; } ok(threw, 'not a JPEG: refused');
});

test('names, file names, paper size by region, sizes', () => {
  const d = new Date(2026, 11, 29);
  eq(M.nameFor(d, []), 'Scan Dec 29'); eq(M.nameFor(d, ['Scan Dec 29', 'scan dec 29 (2)']), 'Scan Dec 29 (3)');
  eq(M.fileName('Taxes: 2026/Q4 *final*'), 'Taxes 2026 Q4 final'); eq(M.fileName('   '), 'Scan');
  eq(M.regionSize('en-US'), 'letter'); eq(M.regionSize('en-GB'), 'a4'); eq(M.regionSize('de-DE'), 'a4'); eq(M.regionSize('es-MX'), 'letter');
  eq(M.bytesText(512), '1 KB'); eq(M.bytesText(3.4 * 1024 * 1024), '3.4 MB'); eq(M.bytesText(42 * 1024 * 1024), '42 MB');
  eq(M.move(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']); eq(M.move(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
});
test('the kept list: nonsense goes, the rest stays in order of use', () => {
  const x = M.cleanIndex({ docs: [null, 7, { id: 'a', name: 'A', t: 1, u: 5, pages: [{ id: 'p', sw: 100, sh: 80, corners: [[0, 0], [1, 0], [1, 1], [0, 1]], look: 'bw', turn: 7 }] },
    { id: 'b', t: 2, pages: [{ id: 'q', corners: 'x', look: 'sepia' }] }, { id: 'a', pages: [{ id: 'z' }] }, { id: 'c', pages: [] }, { id: 'd', thumb: 'javascript:1', pages: [{ id: 'r' }] }] });
  eq(x.docs.map(d => d.id), ['a', 'b', 'd']); eq(x.docs[0].pages[0].turn, 3); eq(x.docs[1].pages[0].look, 'color'); eq(x.docs[1].pages[0].corners, null); eq(x.docs[2].thumb, '');
  eq(M.cleanIndex('junk'), { docs: [] });
});
test('two windows: documents the other one made are kept, deleted ones stay deleted, the newer one wins', () => {
  const a = { id: 'a', u: 5, name: 'A here' }, b = { id: 'b', u: 9, name: 'B old' }, known = new Set(['a', 'b', 'x']);
  const theirs = [{ id: 'a', u: 3, name: 'A there' }, { id: 'b', u: 12, name: 'B renamed there' }, { id: 'c', u: 7, name: 'C from the other window' }, { id: 'x', u: 20, name: 'deleted here' }];
  const m = M.mergeIndex([a, b], theirs, known);
  eq(m.map(d => d.name), ['B renamed there', 'C from the other window', 'A here']);
  eq(M.mergeIndex([a], [], known).map(d => d.id), ['a']);
});
test('finding a page is quick', () => {
  const C = CASES[3], p = photo(Object.assign({}, C, { w: 1200, h: 900 })), a = Date.now(); for (let i = 0; i < 3; i++) M.findPage(p.px, p.w, p.h);
  const per = (Date.now() - a) / 3; console.log('     ' + per.toFixed(0) + ' ms per photo (in a worker on the page)'); ok(per < 400, per + ' ms');
});

console.log(right + ' right' + (process.exitCode ? '' : '') + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
