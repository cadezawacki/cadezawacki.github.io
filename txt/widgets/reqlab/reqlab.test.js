// Request Lab — model tests. Run: node txt/widgets/reqlab/reqlab.test.js
'use strict';
const assert = require('assert');
const path = require('path');
const { spawnSync } = require('child_process');
const M = require(path.join(__dirname, 'reqlab.js'));

let checks = 0, fails = 0;
const plain = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
function ok(cond, msg) { checks++; if (!cond) { fails++; console.error('FAIL: ' + msg); } }
function eq(a, b, msg) {
  checks++;
  try { assert.deepStrictEqual(plain(a), plain(b)); } catch (e) {
    fails++; console.error('FAIL: ' + msg + '\n   got: ' + JSON.stringify(a) + '\n  want: ' + JSON.stringify(b));
  }
}
function section(name, fn) {
  try { fn(); } catch (e) { fails++; console.error('FAIL (threw) in ' + name + ': ' + (e && e.stack || e)); }
}
const R = (o) => M.normReq(Object.assign({}, o));
const hdr = (q, name) => { const h = q.headers.find((x) => x.k.toLowerCase() === name.toLowerCase()); return h ? h.v : undefined; };
const kv = (list) => list.map((r) => [r.k, r.v]);
const curl = (s) => { const r = M.parseCurl(s); if (!r.ok) throw new Error('parseCurl failed: ' + r.error + ' — ' + s); return r; };

// ---------------------------------------------------------------------------------------------
section('cURL: basics and quoting', () => {
  let r = curl('curl https://api.example.test/items');
  eq([r.req.method, r.req.url, r.req.headers.length, r.req.body.mode], ['GET', 'https://api.example.test/items', 0, 'none'], 'plain GET');
  eq(r.warnings, [], 'plain GET has no warnings');

  r = curl("curl 'https://api.example.test/a b?x=1&y' -H 'X-Name: Ann Lee'");
  eq(r.req.url, 'https://api.example.test/a b?x=1&y', 'single-quoted URL keeps spaces');
  eq(hdr(r.req, 'X-Name'), 'Ann Lee', 'single-quoted header');
  eq(r.req.params, [{ k: 'x', v: '1', on: true }, { k: 'y', v: '', on: true, eq: false }], 'params from the URL');

  r = curl('curl "https://x.test/p" -H "X-Quote: say \\"hi\\" \\\\ back"');
  eq(hdr(r.req, 'X-Quote'), 'say "hi" \\ back', 'double quotes with escapes');

  r = curl("curl https://x.test -H 'X-Mixed: it'\\''s here'");
  eq(hdr(r.req, 'X-Mixed'), "it's here", "the '\\'' idiom");

  r = curl("curl https://x.test -H $'X-Ansi: tab\\there' -H X-Bare:yes");
  eq(hdr(r.req, 'X-Ansi'), 'tab\there', "$'…' ANSI quoting");
  eq(hdr(r.req, 'X-Bare'), 'yes', 'unquoted header');

  r = curl('$ curl https://x.test/prompt');
  eq(r.req.url, 'https://x.test/prompt', 'leading shell prompt is ignored');

  r = curl('curl example.test/no-scheme');
  eq(r.req.url, 'http://example.test/no-scheme', 'URL without a scheme gets http:// like curl');

  r = curl('curl https://x.test/a | jq .');
  eq([r.req.url, r.warnings], ['https://x.test/a', []], 'stops at a pipe');
  r = curl('curl https://x.test/a > out.json && echo done');
  eq([r.req.url, r.warnings], ['https://x.test/a', []], 'skips redirections and stops at &&');

  ok(!M.parseCurl('wget https://x.test').ok, 'not a curl command → error');
  ok(!M.parseCurl('curl -H "A: b"').ok, 'curl without a URL → error');
});

section('cURL: -X, -H, -d, --data-raw, --json', () => {
  let r = curl("curl -X PUT https://x.test/items/1 -H 'Content-Type: application/json' -d '{\"a\":1}'");
  eq(r.req.method, 'PUT', '-X PUT');
  eq(r.req.body.mode, 'json', 'JSON content type → JSON body');
  eq(JSON.parse(r.req.body.text), { a: 1 }, 'JSON body text');

  r = curl("curl https://x.test/login -d 'user=ann&pass=s%20t%26u'");
  eq(r.req.method, 'POST', '-d implies POST');
  eq(r.req.body.mode, 'form', 'key=value body → form');
  eq(kv(r.req.body.form), [['user', 'ann'], ['pass', 's t&u']], 'form fields are decoded');

  r = curl("curl https://x.test -d a=1 -d b=2");
  eq(kv(r.req.body.form), [['a', '1'], ['b', '2']], 'several -d are joined with &');

  r = curl("curl https://x.test --data-raw '@not-a-file'");
  eq([r.req.body.mode, r.req.body.text, r.warnings.length], ['raw', '@not-a-file', 0], '--data-raw keeps a leading @');

  r = curl("curl https://x.test -d '@body.json'");
  ok(r.warnings.some((w) => /files can’t be read/.test(w)), '-d @file warns');

  r = curl("curl https://x.test -d 'flag'");
  eq([r.req.body.mode, r.req.body.text], ['raw', 'flag'], 'a bare word body stays raw (not flag=)');

  r = curl("curl --json '{\"x\":[1,2]}' https://x.test/j");
  eq([r.req.method, r.req.body.mode], ['POST', 'json'], '--json → POST JSON');
  eq([hdr(r.req, 'Content-Type'), hdr(r.req, 'Accept')], ['application/json', 'application/json'], '--json adds both headers');
  eq(JSON.parse(r.req.body.text), { x: [1, 2] }, '--json body');

  r = curl("curl --json '{\"a\":1}' -H 'Accept: text/plain' https://x.test");
  eq(hdr(r.req, 'Accept'), 'text/plain', '--json keeps an explicit Accept');

  r = curl("curl -sSL -XPOST -H'X-A: 1' https://x.test/c");
  eq([r.req.method, hdr(r.req, 'X-A'), r.warnings], ['POST', '1', []], 'combined short flags and attached values');

  r = curl('curl --request PATCH --url https://x.test/u --header "X-B: 2"');
  eq([r.req.method, r.req.url, hdr(r.req, 'X-B')], ['PATCH', 'https://x.test/u', '2'], 'long options');

  r = curl("curl -H 'X-Empty;' -H 'Accept:' https://x.test");
  eq(r.req.headers, [{ k: 'X-Empty', v: '', on: true }], '"Name;" sends an empty header, "Name:" removes one');

  r = curl('curl -I https://x.test/h');
  eq(r.req.method, 'HEAD', '-I → HEAD');
});

section('cURL: auth, -G, --data-urlencode, -F', () => {
  let r = curl('curl -u alice:s3cr:et https://x.test');
  eq([r.req.auth.type, r.req.auth.user, r.req.auth.pass], ['basic', 'alice', 's3cr:et'], '-u user:pass (colon in password)');
  r = curl('curl --user alice https://x.test');
  eq([r.req.auth.user, r.req.auth.pass], ['alice', ''], '-u without a password');

  r = curl("curl https://x.test -H 'Authorization: Bearer abc.def'");
  eq([r.req.auth.type, r.req.auth.token, r.req.headers.length], ['bearer', 'abc.def', 0], 'Bearer header → auth helper');
  r = curl("curl https://x.test -H 'Authorization: Basic YWxpY2U6cHc='");
  eq([r.req.auth.type, r.req.auth.user, r.req.auth.pass], ['basic', 'alice', 'pw'], 'Basic header → auth helper');
  r = curl('curl https://x.test --oauth2-bearer tok');
  eq([r.req.auth.type, r.req.auth.token], ['bearer', 'tok'], '--oauth2-bearer');

  r = curl('curl -G https://x.test/search -d q=cats -d page=2');
  eq([r.req.method, r.req.url, r.req.body.mode], ['GET', 'https://x.test/search?q=cats&page=2', 'none'], '-G moves data into the query');
  eq(kv(r.req.params), [['q', 'cats'], ['page', '2']], '-G params');

  r = curl("curl https://x.test --data-urlencode 'msg=hello world&more' --data-urlencode 'n=1'");
  eq(r.req.body.mode, 'form', '--data-urlencode → form');
  eq(kv(r.req.body.form), [['msg', 'hello world&more'], ['n', '1']], '--data-urlencode name=value is encoded');
  r = curl("curl https://x.test --data-urlencode '=just text'");
  eq([r.req.body.mode, r.req.body.text], ['raw', 'just%20text'], '--data-urlencode =text sends just the encoded text');

  r = curl("curl https://x.test/up -F 'file=@/home/u/photo.png;type=image/png' -F 'title=Hi there' --form-string 'raw=@literal'");
  eq([r.req.method, r.req.body.mode], ['POST', 'multipart'], '-F → multipart POST');
  eq(r.req.body.parts.map((p) => [p.k, p.file, p.file ? p.fname : p.v]),
    [['file', true, 'photo.png'], ['title', false, 'Hi there'], ['raw', false, '@literal']], 'multipart parts');

  r = curl('curl https://x.test -A "Robot/1" -e https://ref.test -b "a=1; b=2" -r 0-99');
  eq([hdr(r.req, 'User-Agent'), hdr(r.req, 'Referer'), hdr(r.req, 'Cookie'), hdr(r.req, 'Range')],
    ['Robot/1', 'https://ref.test', 'a=1; b=2', 'bytes=0-99'], '-A -e -b -r become headers');

  r = curl('curl https://x.test -m 7.5');
  eq(r.req.opt.timeout, 8, '-m sets the timeout (rounded up)');
});

section('cURL: multiline, $VAR, shells, warnings', () => {
  let r = curl([
    'curl -X POST \\',
    '  https://x.test/v1/things \\',
    "  -H 'Accept: application/json' \\",
    "  -d '{\"n\":2}'",
  ].join('\n'));
  eq([r.req.method, r.req.url, hdr(r.req, 'Accept'), r.req.body.mode], ['POST', 'https://x.test/v1/things', 'application/json', 'json'], 'backslash-newline continuations');
  ok(r.warnings.length === 1 && /no Content-Type/.test(r.warnings[0]), 'JSON with no Content-Type warns once');

  r = curl('curl https://x.test \\\r\n  -H "X-CRLF: 1"');
  eq(hdr(r.req, 'X-CRLF'), '1', 'CRLF continuations');

  r = curl('curl "$BASE/items/${ID}" -H "Authorization: Bearer $TOKEN" -H \'X-Literal: $NOPE\'');
  eq(r.req.url, '{{BASE}}/items/{{ID}}', '$VAR and ${VAR} → {{VAR}}');
  eq([r.req.auth.type, r.req.auth.token], ['bearer', '{{TOKEN}}'], '$TOKEN in a header');
  eq(hdr(r.req, 'X-Literal'), '$NOPE', 'single quotes keep $ literal');

  // a browser dev-tools "Copy as cURL (bash)" export
  r = curl("curl 'https://x.test/api' \\\n  -H 'accept: */*' \\\n  -H 'content-type: application/json' \\\n  --data-raw $'{\"s\":\"it\\'s\"}' \\\n  --compressed");
  eq([r.req.body.mode, r.req.body.text, r.warnings], ['json', '{"s":"it\'s"}', []], 'bash export with $\'…\' body and --compressed');

  // a browser dev-tools "Copy as cURL (cmd)" export
  r = curl('curl ^"https://x.test/api?q=1^" ^\n  -H ^"accept: application/json^" ^\n  --data-raw ^"^{^\\^"a^\\^":1^}^"');
  eq([r.req.url, hdr(r.req, 'accept')], ['https://x.test/api?q=1', 'application/json'], 'cmd export: URL and header');
  eq(JSON.parse(r.req.body.text), { a: 1 }, 'cmd export: body');

  // PowerShell backtick continuations
  r = curl("curl https://x.test/ps `\n  -H 'X-A: 1'");
  eq(hdr(r.req, 'X-A'), '1', 'PowerShell continuations');

  r = curl('curl https://x.test/w -o out.json --digest -u a:b --frobnicate https://x.test/second');
  ok(r.warnings.some((w) => /--digest isn’t supported/.test(w)), 'unsupported auth warns');
  ok(r.warnings.some((w) => /Ignored --frobnicate/.test(w)), 'unknown option warns');
  ok(r.warnings.some((w) => /Only the first URL/.test(w)), 'extra URL warns');
  ok(!r.warnings.some((w) => /out\.json/.test(w)), '-o value is consumed quietly');
});

// ---------------------------------------------------------------------------------------------
section('fetch() parsing', () => {
  let r = M.parseFetch('fetch("https://x.test/a", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer abc" }, body: JSON.stringify({ a: 1, b: [true, null, "s"] }) })');
  ok(r.ok, 'object-literal fetch parses');
  eq([r.req.method, r.req.url, r.req.auth.type, r.req.auth.token, r.req.body.mode], ['POST', 'https://x.test/a', 'bearer', 'abc', 'json'], 'fetch: method, auth, body mode');
  eq(JSON.parse(r.req.body.text), { a: 1, b: [true, null, 's'] }, 'JSON.stringify body');

  // the shape browsers' dev tools produce
  r = M.parseFetch([
    'fetch("https://x.test/api?page=2", {',
    '  "headers": {',
    '    "accept": "*/*",',
    '    "content-type": "application/json"',
    '  },',
    '  "referrer": "https://x.test/",',
    '  "body": "{\\"a\\":1}",',
    '  "method": "PUT",',
    '  "mode": "cors",',
    '  "credentials": "include"',
    '});',
  ].join('\n'));
  eq([r.req.method, r.req.opt.cred, r.req.body.mode, hdr(r.req, 'accept')], ['PUT', true, 'json', '*/*'], 'dev-tools style fetch');
  eq(kv(r.req.params), [['page', '2']], 'fetch URL params');

  r = M.parseFetch("const base = 'https://x.test/';\nconst opts = { method: 'PATCH', headers: new Headers({ 'X-A': '1' }), body: 'plain text' };\nawait fetch(base + 'items', opts);");
  eq([r.req.method, r.req.url, hdr(r.req, 'X-A'), r.req.body.mode, r.req.body.text], ['PATCH', 'https://x.test/items', '1', 'raw', 'plain text'], 'variables, concatenation, Headers');

  r = M.parseFetch("fetch('https://x.test/f', { method: 'POST', body: new URLSearchParams({ a: '1', b: 'two words' }) })");
  eq([r.req.body.mode, kv(r.req.body.form)], ['form', [['a', '1'], ['b', 'two words']]], 'URLSearchParams body');

  r = M.parseFetch("const fd = new FormData();\nfd.append('name', 'Ann');\nfd.append('photo', input.files[0], 'me.png');\nfetch('https://x.test/u', { method: 'POST', body: fd });");
  eq(r.req.body.mode, 'multipart', 'FormData body');
  eq(r.req.body.parts.map((p) => [p.k, p.file]), [['name', false], ['photo', true]], 'FormData parts');
  ok(r.warnings.some((w) => /Pick the files/.test(w)), 'FormData with files warns');

  r = M.parseFetch('fetch(`https://x.test/items/${id}?q=${encodeURIComponent(term)}`)');
  ok(r.ok && /^https:\/\/x\.test\/items\//.test(r.req.url), 'template literal URL');

  r = M.parseFetch("fetch('https://x.test/b', { headers: { Authorization: 'Basic ' + btoa('ann:pw') } })");
  eq([r.req.auth.type, r.req.auth.user, r.req.auth.pass], ['basic', 'ann', 'pw'], "btoa() Basic auth");

  ok(!M.parseFetch('console.log(1)').ok, 'no fetch call → error');
  eq(M.parseImport('fetch("https://x.test")').req.url, 'https://x.test', 'parseImport routes fetch');
  eq(M.parseImport('curl https://x.test/c').req.url, 'https://x.test/c', 'parseImport routes curl');
  eq(M.parseImport('https://x.test/plain?a=1').req.params.length, 1, 'parseImport takes a bare URL');
  ok(!M.parseImport('hello').ok, 'parseImport rejects other text');
});

// ---------------------------------------------------------------------------------------------
function normBody(b) {
  if (!b) return null;
  if (b.kind === 'text') {
    if (b.json) { try { return { kind: 'json', v: JSON.parse(b.text) }; } catch (e) { /* fall through */ } }
    return { kind: 'text', v: b.text };
  }
  if (b.kind === 'form') return { kind: 'form', v: b.fields };
  return { kind: 'multipart', v: b.parts.map((p) => (p.file ? [p.k, '@' + p.fname] : [p.k, p.v])) };
}
function shape(b) {
  const hs = b.headers.map((h) => [h[0].toLowerCase(), h[1]]).sort((x, y) => (x[0] + x[1] < y[0] + y[1] ? -1 : 1));
  return { method: b.method, url: b.url, headers: hs, body: normBody(b.body), cred: b.cred };
}
const SAMPLES = {
  'GET with params': R({ method: 'GET', url: 'https://api.x.test/v1/items?limit=10&tag=a b&flag', params: M.parseQuery('limit=10&tag=a b&flag'), headers: [{ k: 'Accept', v: 'application/json', on: true }] }),
  'POST JSON': R({ method: 'POST', url: 'https://api.x.test/v1/items', body: { mode: 'json', text: '{\n  "name": "Ann ☃",\n  "n": 2,\n  "tags": ["x", "y"],\n  "ok": true,\n  "nil": null\n}' } }),
  'PUT form': R({ method: 'PUT', url: 'https://api.x.test/form', body: { mode: 'form', form: [{ k: 'a', v: '1 & 2', on: true }, { k: 'b', v: 'é=ü', on: true }, { k: 'off', v: 'x', on: false }] } }),
  'DELETE with headers': R({ method: 'DELETE', url: 'https://api.x.test/items/7', headers: [{ k: 'X-Reason', v: "it's \"old\" $HOME `x`", on: true }, { k: 'X-Off', v: 'no', on: false }] }),
  'Basic auth': R({ method: 'GET', url: 'https://api.x.test/me', auth: { type: 'basic', user: 'ann', pass: 'p@ss:w0rd' } }),
  'Bearer auth': R({ method: 'GET', url: 'https://api.x.test/me', auth: { type: 'bearer', token: 'abc.def.ghi' } }),
  'API key (query)': R({ method: 'GET', url: 'https://api.x.test/q?x=1', auth: { type: 'apikey', key: 'api_key', value: 'k 1', in: 'query' } }),
  'API key (header)': R({ method: 'GET', url: 'https://api.x.test/q', auth: { type: 'apikey', key: 'X-Api-Key', value: 'k1', in: 'header' } }),
  'PATCH raw text': R({ method: 'PATCH', url: 'https://api.x.test/t', body: { mode: 'raw', ctype: 'text/csv', text: "a,b\n1,'two'\n\"3\",\\4" } }),
  'Multipart text': R({ method: 'POST', url: 'https://api.x.test/up', body: { mode: 'multipart', parts: [{ k: 'title', v: 'Hello', on: true }, { k: 'note', v: 'semi;colon', on: true }] } }),
  'Custom method': R({ method: 'PURGE', url: 'https://api.x.test/cache' }),
  'Cookies': R({ method: 'GET', url: 'https://api.x.test/c', opt: { timeout: 30, cred: true } }),
};

section('code generation round trips', () => {
  Object.keys(SAMPLES).forEach((name) => {
    const b1 = M.build(SAMPLES[name], {});
    // cURL
    const c = M.toCurl(b1);
    const pc = M.parseCurl(c);
    ok(pc.ok, name + ': toCurl output parses');
    if (pc.ok) {
      const b2 = M.build(pc.req, {});
      const s1 = shape(b1), s2 = shape(b2);
      if (name === 'Cookies') { s1.cred = s2.cred = false; }           // curl has no "send browser cookies"
      eq(s2, s1, name + ': build → toCurl → parseCurl → build');
      eq(pc.warnings, [], name + ': curl round trip has no warnings');
    }
    // fetch
    const f = M.toFetch(b1);
    const pf = M.parseFetch(f);
    ok(pf.ok, name + ': toFetch output parses');
    if (pf.ok) {
      const b3 = M.build(pf.req, {});
      const s1 = shape(b1), s3 = shape(b3);
      if (name === 'Multipart text') { s1.headers = s1.headers.filter((h) => h[0] !== 'content-type'); s3.headers = s3.headers.filter((h) => h[0] !== 'content-type'); }
      eq(s3, s1, name + ': build → toFetch → parseFetch → build');
    }
  });
});

section('generated fetch() code runs', () => {
  Object.keys(SAMPLES).forEach((name) => {
    const b = M.build(SAMPLES[name], {});
    if (b.body && b.body.kind === 'multipart') return;   // needs a real FormData
    const code = M.toFetch(b);
    let got = null;
    const fakeFetch = (url, init) => { got = { url, init: init || {} }; return Promise.resolve({ status: 200, text: () => Promise.resolve('') }); };
    const btoa = (s) => Buffer.from(s, 'latin1').toString('base64');
    const run = new Function('fetch', 'btoa', 'console', 'URLSearchParams', 'return (async () => {\n' + code + '\n})();');
    return run(fakeFetch, btoa, { log() {} }, URLSearchParams).then(() => {
      checks++;
      try {
        assert.strictEqual(got.url, b.url);
        assert.strictEqual(got.init.method || 'GET', b.method);
        const hs = Object.keys(got.init.headers || {}).map((k) => [k.toLowerCase(), got.init.headers[k]]).sort();
        const want = b.headers.map((h) => [h[0].toLowerCase(), h[1]]).sort();
        assert.deepStrictEqual(hs, want);
        if (b.body && b.body.kind === 'text') {
          if (b.body.json) assert.deepStrictEqual(JSON.parse(got.init.body), JSON.parse(b.body.text));
          else assert.strictEqual(got.init.body, b.body.text);
        }
        if (b.body && b.body.kind === 'form') assert.strictEqual(String(got.init.body), new URLSearchParams(b.body.fields).toString());
      } catch (e) { fails++; console.error('FAIL: ' + name + ': running toFetch output — ' + e.message); }
    }, (e) => { checks++; fails++; console.error('FAIL: ' + name + ': toFetch output threw — ' + e.message); });
  });
});

section('Python code', () => {
  const py = spawnSync('python3', ['-c', 'import ast,sys\nsrc=sys.stdin.read()\nfor i,s in enumerate(src.split("\\n#####\\n")):\n  ast.parse(s)\nprint("ok")'],
    { input: Object.keys(SAMPLES).map((n) => M.toPython(M.build(SAMPLES[n], {}))).join('\n#####\n'), encoding: 'utf8' });
  if (py.error) console.log('  (python3 not found — skipped the syntax check)');
  else ok(py.status === 0 && /ok/.test(py.stdout), 'toPython output is valid Python' + (py.stderr ? ' — ' + py.stderr.trim().split('\n').pop() : ''));

  let p = M.toPython(M.build(SAMPLES['POST JSON'], {}));
  ok(/requests\.post\(url, headers=headers, json=payload, timeout=30\)/.test(p), 'Python: json= payload');
  ok(/"nil": None/.test(p) && /"ok": True/.test(p), 'Python: None / True literals');
  p = M.toPython(M.build(SAMPLES['Basic auth'], {}));
  ok(/auth=\("ann", "p@ss:w0rd"\)/.test(p) && !/Authorization/.test(p), 'Python: Basic auth as auth=(…)');
  p = M.toPython(M.build(SAMPLES['Custom method'], {}));
  ok(/requests\.request\("PURGE", url/.test(p), 'Python: custom method');
  p = M.toPython(M.build(R({ method: 'GET', url: 'https://x.test', headers: [{ k: 'X-A', v: '1', on: true }, { k: 'X-A', v: '2', on: true }] }), {}));
  ok(/"X-A": "1, 2"/.test(p), 'Python: repeated headers are joined');
});

section('code generation details', () => {
  let c = M.toCurl(M.build(R({ method: 'GET', url: 'https://x.test/a' }), {}));
  eq(c, 'curl https://x.test/a', 'short GET stays on one line');
  c = M.toCurl(M.build(SAMPLES['POST JSON'], {}));
  ok(/^curl https:\/\/api\.x\.test\/v1\/items \\\n  -H 'Content-Type: application\/json' \\\n  --data-raw '/.test(c), 'POST is implied by the body; long commands wrap');
  c = M.toCurl(M.build(SAMPLES['Basic auth'], {}));
  ok(/-u 'ann:p@ss:w0rd'|-u ann:p@ss:w0rd/.test(c) && !/Authorization/.test(c), 'Basic auth → -u');
  c = M.toCurl(M.build(R({ method: 'HEAD', url: 'https://x.test' }), {}));
  ok(/--head/.test(c) && !/-X/.test(c), 'HEAD → --head');
  const http = M.toHttp(M.build(SAMPLES['POST JSON'], {}));
  ok(/^POST https:\/\/api\.x\.test\/v1\/items\nContent-Type: application\/json\n\n\{/.test(http), 'toHttp layout');
});

// ---------------------------------------------------------------------------------------------
section('variables', () => {
  const vars = { host: 'api.x.test', ver: 'v2', base: 'https://{{host}}/{{ver}}', a: '{{b}}', b: '{{a}}', sp: 'S' };
  eq(M.subst('{{base}}/items', vars), 'https://api.x.test/v2/items', 'nested variables');
  eq(M.subst('{{ sp }}-{{sp}}', vars), 'S-S', 'spaces inside braces');
  const missing = {};
  eq(M.subst('{{host}}/{{nope}}/{{nope}}', vars, { missing }), 'api.x.test/{{nope}}/{{nope}}', 'unknown names stay as written');
  eq(Object.keys(missing), ['nope'], 'unknown names are collected');
  ok(typeof M.subst('{{a}}', vars) === 'string', 'a cycle stops instead of looping');
  eq(M.subst('no vars', vars), 'no vars', 'text without braces');
  eq(M.subst(null, vars), '', 'null → empty');
  const now = Date.UTC(2026, 0, 2, 3, 4, 5);
  eq(M.subst('{{$timestamp}}|{{$isoTimestamp}}|{{$randomInt}}', {}, { now, rand: () => 0.5 }), Math.floor(now / 1000) + '|2026-01-02T03:04:05.000Z|500', 'dynamic variables');
  ok(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(M.subst('{{$uuid}}', {})), '$uuid is a v4 UUID');
  eq(M.subst('{{$timestamp}}', { $timestamp: 'mine' }), 'mine', 'a defined variable beats a dynamic one');
  eq(M.subst('Bearer {{token}} {{host}}', { token: 'SECRET', host: 'h' }, { keep: { token: 1 } }), 'Bearer {{token}} h', 'keep leaves secrets as {{name}}');
  eq(M.findVars('{{a}} {{ b }} {{a}} {{$uuid}}'), ['a', 'b', '$uuid'], 'findVars');
  eq(M.reqVars(R({ url: '{{h}}/x', headers: [{ k: 'X', v: '{{hv}}', on: true }, { k: 'Y', v: '{{off}}', on: false }], auth: { type: 'bearer', token: '{{t}}' }, body: { mode: 'json', text: '{"a": {{n}}}' } })),
    ['h', 't', 'hv', 'n'], 'reqVars skips switched-off rows');

  const b = M.build(R({ url: '{{base}}/q?term={{term}}', headers: [{ k: 'X-Ver', v: '{{ver}}', on: true }], body: { mode: 'json', text: '{"n": {{n}}}' }, method: 'POST' }), Object.assign({ n: '3', term: 'a b' }, vars));
  eq([b.url, b.headers[0], b.body.text, b.missing], ['https://api.x.test/v2/q?term=a b', ['X-Ver', 'v2'], '{"n": 3}', []], 'build substitutes everywhere');
  eq(M.build(R({ url: 'https://x.test/{{gone}}' }), {}).missing, ['gone'], 'build reports missing names');
});

section('URL ↔ params', () => {
  eq(M.parseQuery('a=1&b&c=&=v&&d=x=y'), [
    { k: 'a', v: '1', on: true }, { k: 'b', v: '', on: true, eq: false }, { k: 'c', v: '', on: true }, { k: '', v: 'v', on: true }, { k: 'd', v: 'x=y', on: true },
  ], 'parseQuery keeps text raw, notes "b" without "="');
  eq(M.buildQuery(M.parseQuery('a=1&b&c=&d=x=y')), 'a=1&b&c=&d=x=y', 'parse → build is lossless');
  eq(M.urlWithParams('https://x.test/p?old=1#frag', [{ k: 'n', v: '2', on: true }]), 'https://x.test/p?n=2#frag', 'hash is kept');
  eq(M.urlWithParams('https://x.test/p?a=1', []), 'https://x.test/p', 'no rows → no "?"');
  eq(M.buildQuery([{ k: 'a=b', v: 'x&y#z 50% %20', on: true }]), 'a%3Db=x%26y%23z 50%25 %20', 'only structural characters are escaped');
  eq(M.buildQuery([{ k: 'a', v: '1', on: true }, { k: 'b', v: '2', on: false }, { k: '', v: '', on: true }]), 'a=1', 'switched-off and empty rows are left out');
  const old = [{ k: 'a', v: '1', on: true }, { k: 'b', v: '2', on: false }, { k: 'c', v: '3', on: true }];
  eq(M.paramsFromUrl('https://x.test/?a=1&c=33&d=4', old), [{ k: 'a', v: '1', on: true }, { k: 'b', v: '2', on: false }, { k: 'c', v: '33', on: true }, { k: 'd', v: '4', on: true }],
    'editing the URL keeps switched-off rows in place');
  eq(M.paramsFromUrl('https://x.test/', old), [{ k: 'b', v: '2', on: false }], 'clearing the query keeps only switched-off rows');
  const t = M.parseQuery(M.splitUrl('{{base}}/s?q={{term}}&n=1#top').query);
  eq(t, [{ k: 'q', v: '{{term}}', on: true }, { k: 'n', v: '1', on: true }], 'variables in the query');
  eq(M.urlWithParams('{{base}}/s?q={{term}}&n=1#top', t), '{{base}}/s?q={{term}}&n=1#top', 'variables survive a rebuild');
  eq(M.splitUrl('https://x.test/a?b=1?c#d?e'), { base: 'https://x.test/a', query: 'b=1?c', hash: '#d?e' }, 'splitUrl');
  eq(M.ensureScheme('localhost:3000/x'), 'http://localhost:3000/x', 'localhost gets http://');
  eq(M.ensureScheme('api.x.test/v1'), 'https://api.x.test/v1', 'other hosts get https://');
  eq(M.ensureScheme('{{base}}/v1'), '{{base}}/v1', 'a leading variable is left alone');
});

section('build: auth, bodies, warnings, check', () => {
  let b = M.build(SAMPLES['API key (query)'], {});
  eq(b.url, 'https://api.x.test/q?x=1&api_key=k%201', 'API key in the query');
  b = M.build(SAMPLES['API key (header)'], {});
  eq(b.headers, [['X-Api-Key', 'k1']], 'API key in a header');
  b = M.build(SAMPLES['Basic auth'], {});
  eq(b.headers, [['Authorization', 'Basic ' + Buffer.from('ann:p@ss:w0rd').toString('base64')]], 'Basic header');
  b = M.build(R({ url: 'https://x.test', headers: [{ k: 'Authorization', v: 'old', on: true }], auth: { type: 'bearer', token: 't' } }), {});
  eq(b.headers, [['Authorization', 'Bearer t']], 'the auth helper replaces a typed Authorization header');
  b = M.build(R({ url: 'https://x.test', method: 'POST', headers: [{ k: 'Content-Type', v: 'multipart/form-data', on: true }], body: { mode: 'multipart', parts: [{ k: 'a', v: '1', on: true }] } }), {});
  eq([b.headers, b.warnings], [[], ['multipart-ct']], 'a typed multipart Content-Type is dropped (the browser sets the boundary)');
  b = M.build(R({ url: 'https://x.test', method: 'GET', body: { mode: 'raw', text: 'x' } }), {});
  ok(b.warnings.indexOf('get-body') >= 0, 'GET with a body warns');
  b = M.build(R({ url: 'https://x.test', method: 'POST', body: { mode: 'json', text: '' } }), {});
  eq([b.body, b.headers], [null, []], 'an empty JSON body sends nothing');
  eq(M.formEncode([['a b', 'c&d'], ['e', '{{v}}']]), 'a+b=c%26d&e={{v}}', 'formEncode keeps {{vars}} readable');
  eq(M.check(M.build(R({ url: '' }), {})), 'Enter a URL to send the request to.', 'check: empty URL');
  ok(/variable/.test(M.check(M.build(R({ url: '{{base}}/x' }), {}))), 'check: unresolved variable');
  ok(/only http/i.test(M.check(M.build(R({ url: 'ftp://x.test' }), {}))), 'check: ftp');
  ok(/isn’t valid/.test(M.check(M.build(R({ url: 'https://x.test', headers: [{ k: 'Bad Name', v: '1', on: true }] }), {}))), 'check: bad header name');
  ok(/CONNECT/.test(M.check(M.build(R({ url: 'https://x.test', method: 'CONNECT' }), {}))), 'check: CONNECT');
  eq(M.check(M.build(SAMPLES['POST JSON'], {})), '', 'check: a good request');
  ok(M.forbiddenHeader('Host') && M.forbiddenHeader(' sec-fetch-mode ') && M.forbiddenHeader('Proxy-Authorization') && M.forbiddenHeader('Cookie'), 'forbidden headers');
  ok(!M.forbiddenHeader('Authorization') && !M.forbiddenHeader('X-Host'), 'allowed headers');
});

section('JSON helpers', () => {
  let p = M.prettyJson('{"a":{{n}},"b":"{{s}}","c":[1,{{list}}]}');
  ok(p.ok, 'prettyJson accepts bare {{vars}}');
  eq(p.text, '{\n  "a": {{n}},\n  "b": "{{s}}",\n  "c": [\n    1,\n    {{list}}\n  ]\n}', 'bare {{vars}} come back unquoted');
  p = M.prettyJson('{"a":1,"b":2}', 0);
  eq(p.text, '{"a":1,"b":2}', 'minify');
  let c = M.checkJson('{\n  "a": 1,\n}');
  ok(!c.ok && c.line === 3 && /^[A-Z]/.test(c.error), 'checkJson reports the line: ' + JSON.stringify(c));
  eq(M.checkJson('  '), { ok: true, empty: true }, 'empty JSON is fine');
  ok(M.checkJson('{"s": "{{not a var}}", "t": "}}{{"}').ok, 'braces inside strings are left alone');
  const v = { a: { deep: 'Value' }, list: [1, { deep: 2 }], other: 'nothing' };
  eq(M.jsonSearch(v, 'deep'), [['a', 'deep'], ['list', 1, 'deep']], 'jsonSearch matches keys');
  eq(M.jsonSearch(v, 'VAL'), [['a', 'deep']], 'jsonSearch matches values, any case');
  eq(M.jsonSearch(v, '  '), [], 'blank search');
  eq(M.jsonSearch(null, 'null'), [[]], 'jsonSearch on a bare null');
  ok(M.looksJson(' {"a":1} ') && !M.looksJson('{a:1}') && !M.looksJson('"str"'), 'looksJson');
  eq(['application/json', 'application/problem+json', 'text/html; charset=utf-8', 'image/svg+xml', 'application/atom+xml', 'text/csv', 'application/octet-stream', ''].map(M.kindOf),
    ['json', 'json', 'html', 'image', 'xml', 'text', 'binary', ''], 'kindOf');
});

section('responses and notes', () => {
  eq([200, 302, 404, 503, 0, 101].map(M.statusClass), ['ok', 'redir', 'client', 'server', 'none', 'info'], 'statusClass');
  eq([M.statusText(404), M.statusText(299), M.statusText(200, 'Fine')], ['Not Found', '', 'Fine'], 'statusText');
  eq([M.fmtBytes(512), M.fmtBytes(1536), M.fmtBytes(5 * 1048576)], ['512 B', '1.5 KB', '5.0 MB'], 'fmtBytes');
  eq([M.fmtMs(42), M.fmtMs(1234), M.fmtMs(75000)], ['42 ms', '1.23 s', '1m 15s'], 'fmtMs');
  eq(M.fileNameFor('https://x.test/files/report', 'application/json'), 'report.json', 'file name from the URL + type');
  eq(M.fileNameFor('https://x.test/', 'text/html'), 'response.html', 'fallback file name');
  eq(M.fileNameFor('https://x.test/a', 'application/pdf', 'attachment; filename="Q1 report.pdf"'), 'Q1 report.pdf', 'Content-Disposition filename');
  eq(M.fileNameFor('https://x.test/a', 'text/plain', "attachment; filename*=UTF-8''na%C3%AFve.txt"), 'naïve.txt', 'Content-Disposition filename*');
  eq(M.fileNameFor('https://x.test/a', '', 'attachment; filename="../../etc/passwd"'), '..-..-etc-passwd'.replace(/^\.+/, ''), 'unsafe file names are cleaned');
  eq(M.fence('json', '{"a":1}\n'), '```json\n{"a":1}\n```', 'fence');
  eq(M.fence('', 'has ``` inside'), '````\nhas ``` inside\n````', 'fence grows past backticks inside');
  eq(M.insertPlan('', 10, 10, 'text above', 'text below', 'B'), { from: 10, to: 10, insert: '\nB\n', cursor: 2 }, 'insert on a blank line pads to neighbors');
  eq(M.insertPlan('some text', 0, 9, null, null, 'B'), { from: 9, to: 9, insert: '\n\nB', cursor: 3 }, 'insert after a non-blank line');
  eq([M.langFor('json'), M.langFor('text', 'application/javascript'), M.langFor('text', 'text/plain')], ['json', 'js', 'text'], 'langFor');
});

section('CORS and failure diagnosis', () => {
  const b = M.build(R({ method: 'PUT', url: 'https://api.x.test/a', headers: [{ k: 'X-Test', v: '1', on: true }], body: { mode: 'json', text: '{}' } }), {});
  let d = M.diagnose({ name: 'TypeError', message: 'Failed to fetch', pageOrigin: 'https://notes.example', pageProtocol: 'https:', online: true }, b);
  eq([d.kind, d.chip], ['cors', 'Blocked'], 'a TypeError with no status → CORS explanation');
  ok(d.tips[0].indexOf('`Access-Control-Allow-Origin: https://notes.example`') >= 0, 'names the exact header and origin');
  ok(/PUT method/.test(d.tips[0]) && /X-Test header/.test(d.tips[0]) && /Content-Type: application\/json/.test(d.tips[0]), 'explains why a preflight happens');
  ok(d.tips.some((t) => /cURL/.test(t)), 'offers copy as cURL');
  eq(M.preflightReasons(M.build(R({ method: 'POST', url: 'https://x.test', body: { mode: 'form', form: [{ k: 'a', v: '1', on: true }] } }), {})), [], 'a simple form POST needs no preflight');
  d = M.diagnose({ name: 'TypeError', pageOrigin: 'https://notes.example', pageProtocol: 'https:' }, M.build(R({ url: 'http://api.x.test/a' }), {}));
  eq(d.kind, 'mixed', 'http:// from an https page → mixed content');
  d = M.diagnose({ name: 'TypeError', pageOrigin: 'https://notes.example', pageProtocol: 'https:' }, M.build(R({ url: 'http://localhost:8080/a' }), {}));
  eq(d.kind, 'cors', 'http://localhost is allowed from https pages');
  eq(M.diagnose({ cancelled: true }, b).kind, 'cancel', 'canceled');
  eq(M.diagnose({ timedOut: true }, b).kind, 'timeout', 'timed out');
  eq(M.diagnose({ name: 'TypeError', online: false }, b).kind, 'offline', 'offline');
  eq(M.diagnose({ name: 'SyntaxError', message: 'bad' }, b).kind, 'error', 'other errors');
  d = M.diagnose({ name: 'TypeError', pageOrigin: 'https://n.example' }, M.build(R({ url: 'https://x.test', opt: { cred: true } }), {}));
  ok(d.tips.some((t) => /Access-Control-Allow-Credentials/.test(t)), 'cookies mode explains credentials');
});

// ---------------------------------------------------------------------------------------------
function mkState(now) {
  const st = M.emptyState();
  const c = M.addCol(st, 'Shop API', now, 'c1');
  const q = R({ method: 'GET', url: 'https://x.test/items' });
  q.id = 'r1'; q.name = 'List items'; q.col = c.id;
  M.saveReq(st, q, now);
  const q2 = R({ method: 'POST', url: 'https://x.test/items', body: { mode: 'json', text: '{"a":1}' } });
  q2.id = 'r2'; q2.name = 'Create item'; q2.col = c.id;
  M.saveReq(st, q2, now);
  M.addEnv(st, 'Local', now, 'e1');
  return st;
}
const clone = (st) => M.normalize(JSON.parse(JSON.stringify(M.serialize(st))), 2e12);

section('synced collections: merge', () => {
  const T = 1.8e12;
  const base = mkState(T);
  eq(M.serialize(clone(base)), M.serialize(base), 'serialize → normalize round trip');

  // both devices edit r1: the newer edit wins
  const a = clone(base), b = clone(base);
  const ra = M.findById(a.reqs, 'r1'); ra.url = 'https://x.test/items?from=a'; M.saveReq(a, ra, T + 10);
  const rb = M.findById(b.reqs, 'r1'); rb.url = 'https://x.test/items?from=b'; M.saveReq(b, rb, T + 20);
  eq(M.findById(M.merge(a, b).reqs, 'r1').url, 'https://x.test/items?from=b', 'newer edit wins (remote newer)');
  eq(M.findById(M.merge(b, a).reqs, 'r1').url, 'https://x.test/items?from=b', 'newer edit wins (local newer)');
  ok(M.same(M.merge(a, b), M.merge(b, a)), 'merge order does not matter without ties');

  // a tie goes to remote
  const t1 = clone(base), t2 = clone(base);
  M.findById(t1.reqs, 'r1').name = 'Local name'; M.findById(t2.reqs, 'r1').name = 'Remote name';
  eq(M.findById(M.merge(t1, t2).reqs, 'r1').name, 'Remote name', 'ties go to remote');

  // items added on either side are kept
  const x = clone(base), y = clone(base);
  const nx = R({ url: 'https://x.test/x' }); nx.id = 'rx'; nx.name = 'Only on x'; M.saveReq(x, nx, T + 5);
  M.addCol(y, 'Only on y', T + 6, 'cy');
  const m = M.merge(x, y);
  ok(M.findById(m.reqs, 'rx') && M.findById(m.cols, 'cy'), 'additions from both sides survive');

  // deletes win over older edits, lose to newer ones
  const d1 = clone(base), d2 = clone(base);
  M.deleteReq(d1, 'r2', T + 30);
  const e2 = M.findById(d2.reqs, 'r2'); M.saveReq(d2, e2, T + 25);
  let md = M.merge(d1, d2);
  ok(!M.findById(md.reqs, 'r2') && md.gone.r2 === T + 30, 'a delete beats an older edit (tombstone kept)');
  M.saveReq(d2, M.findById(d2.reqs, 'r2'), T + 40);
  md = M.merge(d1, d2);
  ok(!!M.findById(md.reqs, 'r2'), 'an edit made after the delete brings it back');
  ok(!!M.findById(M.normalize(M.serialize(md), T + 50).reqs, 'r2'), '…and survives normalize');

  // deleting a collection deletes its requests everywhere
  const k1 = clone(base), k2 = clone(base);
  M.deleteCol(k1, 'c1', T + 60);
  ok(k1.gone.c1 && k1.gone.r1 && k1.gone.r2 && !k1.reqs.length, 'deleteCol tombstones its requests');
  const mk = M.merge(k2, k1);
  ok(!mk.cols.length && !mk.reqs.length, 'collection delete propagates');

  // idempotent
  const mm = M.merge(x, y);
  ok(M.same(M.merge(mm, mm), mm), 'merge(x, x) = x');
  ok(M.same(M.merge(M.merge(x, y), y), M.merge(x, y)), 'merging again changes nothing');

  // old tombstones are pruned; junk is dropped
  const old = M.serialize(base);
  old.gone = { zz: 1, r9: 1.79e12, 'bad id!': T };
  const n = M.normalize(old, 1.8e12 + 181 * 864e5);
  eq(Object.keys(n.gone), [], 'tombstones older than 180 days are pruned');
  const n2 = M.normalize(old, 1.8e12);
  eq(Object.keys(n2.gone), ['r9'], 'recent tombstones are kept, bad ids dropped');

  const junk = M.normalize({ cols: 'x', reqs: [1, null, { id: 'bad id!' }, { id: 'r1', m: 'get', url: 'x\ny', n: 'A\nB', u: 5 }, { id: 'r1', m: 'POST', url: 'newer', u: 9 }], envs: [{ id: 'e1', v: [['k', 'v'], ['s', 'LEAK', 1], 'junk', [null, null]] }] }, T);
  eq([junk.cols.length, junk.reqs.length, junk.reqs[0].method, junk.reqs[0].url], [0, 1, 'POST', 'newer'], 'normalize drops junk and keeps the newest duplicate');
  eq(junk.envs[0].vars, [{ k: 'k', v: 'v', secret: false }, { k: 's', v: '', secret: true }], 'a secret value in a blob is never taken in');
  eq(M.normalize(null).reqs, [], 'normalize(null)');
  eq(M.normReq({ m: 'get', url: 'u', h: [['A', 'b', 0]], b: { m: 'nope' }, a: { t: 'weird' }, x: { to: 9999 } }).opt.timeout, 600, 'normReq clamps the timeout');
});

section('secrets', () => {
  const T = 1.8e12, st = mkState(T), secrets = {};
  const env = M.findById(st.envs, 'e1');
  M.applyEnvRows(env, [{ k: 'host', v: 'api.x.test', secret: false }, { k: 'token', v: 'TOP-SECRET-123', secret: true }, { k: '', v: '' }], secrets, T + 1);
  eq(env.vars, [{ k: 'host', v: 'api.x.test', secret: false }, { k: 'token', v: '', secret: true }], 'secret values are blanked in the synced state');
  eq(secrets, { e1: { token: 'TOP-SECRET-123' } }, 'secret values go to the device map');
  const blob = JSON.stringify(M.serialize(st));
  ok(blob.indexOf('TOP-SECRET-123') < 0, 'the synced blob never contains a secret value');
  ok(blob.indexOf('["token","",1]') >= 0, 'the blob marks the variable as secret');
  eq(M.envVars(env, secrets), { host: 'api.x.test', token: 'TOP-SECRET-123' }, 'envVars fills secrets on this device');
  eq(M.envVars(env, {}), { host: 'api.x.test', token: '' }, 'another device sees the name with an empty value');
  eq(M.envRows(env, secrets), [{ k: 'host', v: 'api.x.test', secret: false }, { k: 'token', v: 'TOP-SECRET-123', secret: true }], 'envRows for the editor');
  eq(M.secretNames(env), { token: 1 }, 'secretNames');

  const q = R({ url: 'https://{{host}}/me', auth: { type: 'bearer', token: '{{token}}' } });
  const vars = M.envVars(env, secrets);
  ok(M.build(q, vars).headers[0][1] === 'Bearer TOP-SECRET-123', 'sending uses the secret');
  const shared = M.build(q, vars, { keep: M.secretNames(env) });
  const code = [M.toCurl(shared), M.toFetch(shared), M.toPython(shared)].join('\n');
  ok(code.indexOf('TOP-SECRET-123') < 0 && code.indexOf('Bearer {{token}}') >= 0 && code.indexOf('https://api.x.test/me') >= 0, 'copied code keeps secrets as {{token}}');
  const h = M.histEntry(q, { status: 200, ms: 5, size: 9 }, T, 'h1');
  ok(JSON.stringify(h).indexOf('TOP-SECRET-123') < 0, 'history stores the template, not the secret');

  // another device turns a plain variable into a secret: this device keeps the value it had
  const before = clone(st), after = clone(st), sec2 = {};
  const eb = M.findById(before.envs, 'e1'), ea = M.findById(after.envs, 'e1');
  M.applyEnvRows(eb, [{ k: 'key', v: 'plain-value', secret: false }], null, T);
  M.applyEnvRows(ea, [{ k: 'key', v: '', secret: true }], null, T + 9);
  eq(M.keepSecrets(before, after, sec2), 1, 'keepSecrets moves one value');
  eq(sec2, { e1: { key: 'plain-value' } }, '…into this device’s secrets');
  const sec3 = { e1: { key: 'already' } };
  eq([M.keepSecrets(before, after, sec3), sec3.e1.key], [0, 'already'], 'an existing local secret is not overwritten');

  // turning a secret back into a plain variable puts the value in the blob (on purpose) and clears the device map
  M.applyEnvRows(env, [{ k: 'token', v: 'now-public', secret: false }], secrets, T + 2);
  ok(!secrets.e1 && JSON.stringify(M.serialize(st)).indexOf('now-public') >= 0, 'un-secret: value syncs, device map cleared');
  M.applyEnvRows(env, [{ k: 'token', v: 'x', secret: true }], secrets, T + 3);
  M.deleteEnv(st, 'e1', T + 4, secrets);
  ok(!secrets.e1 && st.gone.e1 === T + 4, 'deleting an environment forgets its secrets');
});

section('collections import / export, history, limits', () => {
  const T = 1.8e12, st = mkState(T);
  const ex = M.exportCol(st, 'c1', T);
  eq([ex.format, ex.name, ex.requests.length], ['reqlab-collection', 'Shop API', 2], 'exportCol');
  const im = M.importCollection(JSON.stringify(ex));
  ok(im.ok && im.name === 'Shop API', 'importCollection reads our own export');
  eq(im.reqs.map((q) => [q.name, M.contentKey(q)]), st.reqs.map((q) => [q.name, M.contentKey(q)]), 'export → import keeps every request');

  const v21 = {
    info: { name: 'Other Tool', schema: 'https://schema.example/collection/v2.1.0/collection.json' },
    variable: [{ key: 'base', value: 'https://x.test' }],
    item: [
      { name: 'Users', item: [
        { name: 'Get user', request: { method: 'GET', url: { raw: '{{base}}/users/1?full=1' }, header: [{ key: 'Accept', value: 'application/json' }, { key: 'X-Off', value: '1', disabled: true }], auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{tok}}' }] } } },
        { name: 'Make user', request: { method: 'POST', url: '{{base}}/users', body: { mode: 'raw', raw: '{"n":1}', options: { raw: { language: 'json' } } } } },
      ] },
      { name: 'Login', request: { method: 'POST', url: '{{base}}/login', body: { mode: 'urlencoded', urlencoded: [{ key: 'u', value: 'ann' }] }, auth: { type: 'basic', basic: [{ key: 'username', value: 'ann' }, { key: 'password', value: 'pw' }] } } },
      { name: 'Upload', request: { method: 'POST', url: '{{base}}/up', body: { mode: 'formdata', formdata: [{ key: 'f', type: 'file', src: '/tmp/a.png' }, { key: 't', value: 'x', type: 'text' }] } } },
      { name: 'Query', request: { method: 'POST', url: '{{base}}/gql', body: { mode: 'graphql', graphql: { query: '{ me { id } }', variables: '{"a":1}' } } } },
      { name: 'Bin', request: { method: 'POST', url: '{{base}}/bin', body: { mode: 'file', file: {} } } },
      { name: 'Short', request: 'https://x.test/short' },
    ],
  };
  const r = M.importCollection(v21);
  ok(r.ok, 'v2.1 collection imports');
  eq(r.reqs.map((q) => q.name), ['Users / Get user', 'Users / Make user', 'Login', 'Upload', 'Query', 'Bin', 'Short'], 'folders flatten into names');
  const g = r.reqs[0];
  eq([g.url, g.params.length, g.headers[1].on, g.auth.type, g.auth.token], ['{{base}}/users/1?full=1', 1, false, 'bearer', '{{tok}}'], 'v2.1 request details');
  eq([r.reqs[1].body.mode, r.reqs[2].body.mode, r.reqs[2].auth.user, r.reqs[3].body.parts[0].fname, r.reqs[4].body.mode], ['json', 'form', 'ann', 'a.png', 'json'], 'v2.1 bodies and auth');
  eq(JSON.parse(r.reqs[4].body.text), { query: '{ me { id } }', variables: { a: 1 } }, 'GraphQL becomes a JSON body');
  ok(r.warnings.some((w) => /Bin/.test(w)), 'unsupported bodies warn');
  eq(r.vars, [{ k: 'base', v: 'https://x.test', secret: false }], 'collection variables come along');
  ok(!M.importCollection('not json').ok && !M.importCollection('{}').ok && !M.importCollection('[]').ok, 'bad files are refused');

  let hist = [];
  for (let i = 0; i < 130; i++) hist = M.histAdd(hist, M.histEntry(R({ url: 'https://x.test/' + i }), { status: 200 }, T + i, 'h' + i));
  eq([hist.length, hist[0].q.url], [100, 'https://x.test/129'], 'history keeps the newest 100');
  const big = R({ method: 'POST', url: 'https://x.test', body: { mode: 'raw', text: 'x'.repeat(20000) } });
  const he = M.histEntry(big, {}, T, 'hb');
  eq([he.q.b.t.length, he.q.b.cut], [M.LIM.histBody, 1], 'history trims big bodies');
  ok(/too big/.test(M.saveProblem(st, big)), 'saveProblem: body over the sync limit');
  eq(M.saveProblem(st, SAMPLES['POST JSON']), '', 'saveProblem: fine');
  eq(M.normHist([null, { q: {}, t: 5 }, { q: 1, t: 5 }, { t: 5 }]).length, 1, 'normHist drops junk');
  eq(M.uniqueName([{ id: 'a', name: 'Shop' }, { id: 'b', name: 'shop (2)' }], 'Shop'), 'Shop (3)', 'uniqueName');
  const rn = M.renameCol(st, 'c1', 'Store', T + 1);
  eq([rn.name, rn.u], ['Store', T + 1], 'renameCol');
});

section('small helpers', () => {
  ['', 'a', 'ab', 'abc', 'héllo ✓ 😀', 'user:p@ss'].forEach((s) => eq(M.unb64(M.b64(s)), s, 'b64 round trip: ' + JSON.stringify(s)));
  eq(M.b64('héllo ✓'), Buffer.from('héllo ✓').toString('base64'), 'b64 matches UTF-8 base64');
  eq(M.unb64('!!'), null, 'unb64 rejects junk');
  eq(M.utf8Len('a✓😀'), 1 + 3 + 4, 'utf8Len');
  const q = SAMPLES['PUT form'];
  ok(M.reqEqual(M.normReq(M.serContent(q)), q), 'compact form round trip');
  ok(M.reqEqual(M.cloneReq(q), q) && M.cloneReq(q) !== q, 'cloneReq');
  eq(M.serKV([{ k: 'a', v: '', on: true, eq: false }, { k: 'b', v: '1', on: false }, { k: '', v: '' }], true), [['a', null], ['b', '1', 0]], 'serKV');
  eq(M.normKV([['a', null], ['b', '1', 0]], true), [{ k: 'a', v: '', on: true, eq: false }, { k: 'b', v: '1', on: false }], 'normKV');
  eq(M.shortUrl('https://' + 'a'.repeat(100)).length, 80, 'shortUrl');
  eq([M.timeAgo(0, 10e3), M.timeAgo(0, 300e3), M.timeAgo(0, 7200e3)], ['just now', '5m ago', '2h ago'], 'timeAgo');
  ok(/^r[0-9a-z]+$/.test(M.newId('r')), 'newId');
});

// ---------------------------------------------------------------------------------------------
setTimeout(() => {
  if (fails) { console.error('reqlab: ' + fails + ' of ' + checks + ' checks FAILED'); process.exit(1); }
  console.log('reqlab: ok — ' + checks + ' checks');
}, 50);
