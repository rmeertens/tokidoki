// The website's side of SyncEmulatorTest: logs in to the Firebase emulators
// as <email>, merges a review made "in the browser" into the account with
// the site's own sync-merge.js, the way sync.js does, and prints the
// account's snapshot.   node e2e_site.mjs <email> [cardId]
import { createRequire } from 'node:module';
const M = createRequire(import.meta.url)('../../sync-merge.js');
const [email, cardId] = process.argv.slice(2);
const P = 'tokidoki---japanese-learning';
const AUTH = 'http://127.0.0.1:9099', DOCS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const post = async (url, body, token) => {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j)); return j;
};
await post(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=x`, { requestType: 'EMAIL_SIGNIN', email });
const codes = (await (await fetch(`${AUTH}/emulator/v1/projects/${P}/oobCodes`)).json()).oobCodes.filter(c => c.email === email);
const login = await post(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithEmailLink?key=x`, { email, oobCode: codes.at(-1).oobCode });
const token = login.idToken, uid = login.localId;
const res = await fetch(`${DOCS}/users/${uid}`, { headers: { Authorization: 'Bearer ' + token } });
const doc = await res.json();
const strings = f => Object.fromEntries(Object.entries((doc.fields[f] && doc.fields[f].mapValue.fields) || {}).map(([k, v]) => [k, v.stringValue]));
const enc = { k: strings('k'), s: strings('s'), l: strings('l') };
const remote = M.decodeAccount(enc);
if (cardId) {
  const local = { ...remote };
  const srs = JSON.parse(local.tokidoki_srs || '{}');
  srs[cardId] = { easeFactor: 2.36, interval: 3, repetitions: 2, nextReview: Date.now() + 3 * 86400000 };
  local.tokidoki_srs = JSON.stringify(srs);
  local['tokidoki-theme'] = 'dark';
  const merged = M.mergeAll(remote, M.canonical(local), remote);
  const after = M.encodeAccount(merged);
  const esc = n => /^[A-Za-z_][A-Za-z_0-9]*$/.test(n) ? n : '`' + n.replace(/[\\`]/g, '\\$&') + '`';
  const fields = { data: { integerValue: '2' }, rev: { integerValue: String(Number(doc.fields.rev.integerValue) + 1) } }, paths = ['data', 'rev'];
  for (const [f, n, v] of M.diffAccount(enc, after)) {
    paths.push(`${f}.${esc(n)}`);
    if (v !== undefined) ((fields[f] = fields[f] || { mapValue: { fields: {} } }).mapValue.fields[n] = { stringValue: v });
  }
  await post(`${DOCS}:commit`, { writes: [{ update: { name: `projects/${P}/databases/(default)/documents/users/${uid}`, fields }, updateMask: { fieldPaths: paths }, currentDocument: { updateTime: doc.updateTime } }] }, token);
  console.log(JSON.stringify(merged));
} else console.log(JSON.stringify({ data: doc.fields.data, rev: doc.fields.rev, snapshot: remote }));
