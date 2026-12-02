/* töre mini akış: telefonda tek ekran. Kimlik bu tarayıcıda, dışa aktarılamaz bir anahtar olarak saklanır. */
import { toBase64, unlockIdentity } from '/identity.js';

const $ = id => document.getElementById(id);
const enc = new TextEncoder();
const DB = 'tore-akis', STORE = 'kimlik';
let me = null, snap = null, busy = false;

function db() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const t = d.transaction(STORE, mode), req = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(req?.result); t.onerror = () => fail(t.error);
  });
}
const loadIdentity = () => idb('readonly', s => s.get('ben'));
const saveIdentity = v => idb('readwrite', s => s.put(v, 'ben'));

function keyId(raw) { return toBase64(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
// Username + password always give the same key, on any device. The password never leaves the phone;
// the server only sees signatures. Changing these constants would lock everyone out.
const PKCS8_ED25519 = Uint8Array.from([0x30,0x2e,0x02,0x01,0x00,0x30,0x05,0x06,0x03,0x2b,0x65,0x70,0x04,0x22,0x04,0x20]);
const normUser = u => u.normalize('NFC').trim().toLocaleLowerCase('tr');
// The salt does not contain the address: if the network moves to a new address, the same
// username and password still open the same account.
async function deriveIdentity(username, password) {
  if (!globalThis.isSecureContext || !crypto?.subtle) throw new Error('Bu tarayıcı güvenli bağlantı desteklemiyor.');
  const user = normUser(username);
  if (user.length < 2) throw new Error('Kullanıcı adı en az 2 harf olmalı.');
  if (password.length < 8) throw new Error('Şifre en az 8 karakter olmalı.');
  const material = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const seed = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 310000, salt: enc.encode(`töre-akış|${user}`) }, material, 256));
  const pkcs8 = new Uint8Array(48); pkcs8.set(PKCS8_ED25519); pkcs8.set(seed, 16);
  try {
    let full;
    try { full = await crypto.subtle.importKey('pkcs8', pkcs8, 'Ed25519', true, ['sign']); }
    catch { throw new Error(/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'Bu iPhone çok eski bir iOS kullanıyor. iOS 17 ya da üstüne güncelleyip yeniden dene.' : 'Bu tarayıcı çok eski. Chrome\'u güncelleyip yeniden dene.'); }
    const x = (await crypto.subtle.exportKey('jwk', full)).x;
    const privateKey = await crypto.subtle.importKey('pkcs8', pkcs8, 'Ed25519', false, ['sign']);
    return { id: x, privateKey };
  } finally { seed.fill(0); pkcs8.fill(0); }
}

const signText = async (key, text) => toBase64(new Uint8Array(await crypto.subtle.sign('Ed25519', key, enc.encode(text))));
async function api(action, payload, { id = crypto.randomUUID(), signer = me } = {}) {
  const event = JSON.stringify({ version: 1, id, author: signer.id, issuedAt: new Date().toISOString(), action, payload });
  const signature = await signText(signer.privateKey, event);
  let res;
  try { res = await fetch('/api/event', { method: 'POST', credentials: 'omit', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event, signature }) }); }
  catch { throw new Error('Bağlantı yok. İnternetini kontrol edip yeniden dene.'); }
  let v; try { v = await res.json(); } catch { throw new Error('Sunucudan yanıt alınamadı.'); }
  if (!res.ok || v.ok === false) {
    if (/Olay tarihi|süresi geçmiş|zaman/i.test(v.error || '')) throw new Error('Telefonunun saati yanlış görünüyor. Saati otomatik ayara alıp yeniden dene.');
    throw new Error(v.error || 'İşlem kabul edilmedi.');
  }
  return v;
}

function status(text, error = false) {
  const s = $('status'); s.textContent = text; s.hidden = !text; s.classList.toggle('error', error);
  if (text && !error) setTimeout(() => { if (s.textContent === text) s.hidden = true; }, 3000);
}
async function run(fn, button) {
  if (busy) return; busy = true; if (button) button.disabled = true;
  try { await fn(); } catch (e) { status(e.message || String(e), true); }
  finally { busy = false; if (button) button.disabled = false; }
}
function show(view) { for (const v of ['loading', 'login', 'join', 'reset', 'feed']) $('view-' + v).hidden = v !== view; }

const fmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function when(iso) {
  const t = new Date(iso), s = (Date.now() - t) / 1000;
  if (s < 60) return 'şimdi'; if (s < 3600) return Math.floor(s / 60) + ' dk'; if (s < 86400) return Math.floor(s / 3600) + ' sa';
  return fmt.format(t);
}
const nameOf = id => snap.people.find(p => p.id === id)?.name || 'Biri';
const latest = p => p.versions[p.versions.length - 1];
function titleOf(text) { const first = text.trim().split('\n')[0].trim(); return first.length > 80 ? first.slice(0, 79) + '…' : first; }

async function refresh() {
  snap = await api('snapshot', { page: 1, pageSize: 100 });
  $('invite-open').hidden = $('reset-open').hidden = snap.me.admin !== true; $('logout').hidden = false;
  for (const x of document.querySelectorAll('.admin-only')) x.hidden = snap.me.admin !== true;
  render(); renderDecks();
}

const QUESTION = 'Günün sorusu';
const isQuestion = p => latest(p).topic === QUESTION && snap.people.find(x => x.id === p.author)?.admin === true;

function render() {
  const keep = el => ({
    open: new Set([...el.querySelectorAll('.post form:not([hidden])')].map(f => f.closest('.post').dataset.id + ':' + f.className)),
    drafts: new Map([...el.querySelectorAll('.post textarea,.post input')].filter(x => x.value).map(x => [x.closest('.post').dataset.id + ':' + x.className + ':' + x.parentElement.className, x.value])),
  });
  const before = keep(document.getElementById('view-feed'));
  const posts = snap.feedIds.map(id => snap.posts.find(p => p.id === id)).filter(Boolean);
  const question = posts.find(isQuestion);
  const pinned = $('pinned'); pinned.replaceChildren();
  if (question) pinned.append(postNode(question, before, true));
  const feed = $('feed'); feed.replaceChildren();
  const rest = posts.filter(p => p !== question);
  if (!rest.length && !question) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'Henüz kimse yazmadı. İlk sen yaz.'; feed.append(p); return; }
  for (const post of rest) feed.append(postNode(post, before, false));
}

function postNode(post, before, pinned) {
    const node = $('post-tpl').content.firstElementChild.cloneNode(true), cur = latest(post);
    node.dataset.id = post.id;
    if (pinned) { node.classList.add('pinned'); const tag = document.createElement('p'); tag.className = 'eyebrow'; tag.textContent = QUESTION; node.prepend(tag); node.querySelector('.reply-open').textContent = 'Cevapla'; node.querySelector('.reply-form textarea').placeholder = 'Cevabın'; }
    else if (isQuestion(post)) node.querySelector('.reply-open').textContent = 'Cevapla';
    node.querySelector('.who').textContent = nameOf(post.author);
    node.querySelector('.when').textContent = when(post.createdAt);
    node.querySelector('.text').textContent = cur.text;
    if (post.versions.length > 1) {
      const h = node.querySelector('.history'); h.hidden = false;
      h.querySelector('summary').textContent = `Fikrini ${post.versions.length - 1} kez değiştirdi · önceki hâlleri`;
      const ol = h.querySelector('ol');
      for (let i = post.versions.length - 1; i >= 1; i--) {
        const li = document.createElement('li'), r = document.createElement('span');
        r.className = 'reason'; r.textContent = `Neden değişti: ${post.versions[i].reason}`;
        li.append(r, post.versions[i - 1].text); ol.append(li);
      }
    }
    const mine = post.author === snap.me.id;
    node.querySelector('.edit-open').hidden = !mine;
    const replies = snap.replies.filter(r => r.postId === post.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    for (const r of replies) {
      const d = document.createElement('div'), w = document.createElement('strong'), t = document.createElement('p'), s = document.createElement('span');
      d.className = 'reply'; w.textContent = nameOf(r.author); s.className = 'when muted'; s.textContent = ' ' + when(r.createdAt); t.textContent = r.text;
      d.append(w, s, t); node.querySelector('.replies').append(d);
    }
    const rf = node.querySelector('.reply-form'), ef = node.querySelector('.edit-form');
    node.querySelector('.reply-open').onclick = () => { rf.hidden = !rf.hidden; ef.hidden = true; if (!rf.hidden) rf.querySelector('textarea').focus(); };
    node.querySelector('.edit-open').onclick = () => { ef.hidden = !ef.hidden; rf.hidden = true; if (!ef.hidden) { const t = ef.querySelector('.edit-text'); if (!t.value) t.value = cur.text; t.focus(); } };
    rf.onsubmit = e => { e.preventDefault(); run(async () => {
      await api('reply', { postId: post.id, version: post.currentVersion, quote: cur.text, text: rf.querySelector('textarea').value });
      rf.querySelector('textarea').value = ''; rf.hidden = true; await refresh(); status('Gönderildi.');
    }, rf.querySelector('button')); };
    ef.onsubmit = e => { e.preventDefault(); run(async () => {
      const text = ef.querySelector('.edit-text').value;
      if (text.trim() === cur.text.trim()) throw new Error('Yazı değişmedi.');
      await api('revise_post', { postId: post.id, expectedVersion: post.currentVersion, reason: ef.querySelector('.edit-reason').value, title: titleOf(text), text, topic: cur.topic, subtopic: cur.subtopic, area: cur.area, viewType: cur.viewType });
      ef.querySelector('.edit-text').value = ''; ef.querySelector('.edit-reason').value = ''; ef.hidden = true; await refresh(); status('Değişiklik gerekçesiyle kaydedildi.');
    }, ef.querySelector('button')); };
    for (const f of [rf, ef]) if (before.open.has(post.id + ':' + f.className)) f.hidden = false;
    for (const x of node.querySelectorAll('textarea,input')) { const k = post.id + ':' + x.className + ':' + x.parentElement.className; if (before.drafts.has(k)) x.value = before.drafts.get(k); }
    return node;
}

/* Hızlı seçim: sağa Evet, sola Hayır. Yalnız grup yüzdeleri görünür. */
let openDeck = null, skipped = new Set(), reviewing = false;
function tab(name) {
  for (const t of ['akis', 'secim']) { $('tab-' + t).setAttribute('aria-selected', String(t === name)); $('pane-' + t).hidden = t !== name; }
}
$('tab-akis').onclick = () => tab('akis');
$('tab-secim').onclick = () => tab('secim');

function groupLine(item) {
  return item.yesPct == null ? 'Henüz az kişi seçti; yüzde 5 kişiden sonra görünür.' : `Grubun %${item.yesPct}'i Evet, %${100 - item.yesPct}'i Hayır dedi.`;
}
function renderDecks() {
  const list = $('deck-list'); list.replaceChildren();
  const pending = snap.decks.reduce((n, d) => n + d.items.filter(i => !i.mine).length, 0);
  $('tab-secim').textContent = pending ? `Hızlı seçim (${pending})` : 'Hızlı seçim';
  if (!snap.decks.length) { const p = document.createElement('p'); p.className = 'empty'; p.textContent = 'Henüz deste yok.'; list.append(p); }
  for (const deck of snap.decks) {
    const done = deck.items.filter(i => i.mine).length, b = document.createElement('button');
    b.className = 'deck-row'; b.type = 'button';
    const t = document.createElement('strong'), m = document.createElement('span');
    t.textContent = deck.title; m.className = 'muted small'; m.textContent = `${done}/${deck.items.length} cümle`;
    b.append(t, m); b.onclick = () => { openDeck = deck.id; reviewing = false; renderDeck(); };
    list.append(b);
  }
  if (openDeck) renderDeck();
}
function renderDeck() {
  const deck = snap.decks.find(d => d.id === openDeck);
  $('deck-list-wrap').hidden = !!deck; $('deck-play').hidden = !deck;
  if (!deck) return;
  $('deck-title').textContent = deck.title;
  const next = deck.items.findIndex((i, n) => !i.mine && !skipped.has(deck.id + ':' + n));
  $('deck-card-wrap').hidden = reviewing || next < 0; $('deck-result').hidden = !reviewing && next >= 0;
  if (!reviewing && next >= 0) {
    $('card-text').textContent = deck.items[next].text; $('card-count').textContent = `${deck.items.filter(i => i.mine).length + 1}/${deck.items.length}`;
    $('card').dataset.item = next; $('card').style.transform = ''; $('card').className = 'card';
    return;
  }
  renderResult(deck);
}
function renderResult(deck) {
  const answered = deck.items.map((i, n) => ({ ...i, n })).filter(i => i.mine);
  const withPct = answered.filter(i => i.yesPct != null);
  const apart = withPct.map(i => ({ ...i, gap: i.mine === 'yes' ? 100 - i.yesPct : i.yesPct })).filter(i => i.gap > 50).sort((a, b) => b.gap - a.gap).slice(0, 3);
  const split = deck.items.filter(i => i.yesPct != null).sort((a, b) => Math.abs(a.yesPct - 50) - Math.abs(b.yesPct - 50))[0];
  const box = $('result-body'); box.replaceChildren();
  const block = (title, lines) => { const h = document.createElement('h3'); h.textContent = title; box.append(h); for (const [a, b] of lines) { const p = document.createElement('p'), s = document.createElement('span'); p.textContent = a; s.className = 'muted small'; s.textContent = b; p.append(document.createElement('br'), s); box.append(p); } };
  if (apart.length) block('Grupla en çok ayrıştığın cümleler', apart.map(i => [i.text, `Sen ${i.mine === 'yes' ? 'Evet' : 'Hayır'} dedin; grubun %${i.gap}'i öteki tarafta.`]));
  else if (withPct.length) block('Grupla ayrışman', [['Seçimlerinin çoğu grubun çoğunluğuyla aynı.', '']]);
  if (split) block('Grubu en çok bölen cümle', [[split.text, groupLine(split)]]);
  if (snap.similar) block('Sana en çok benzeyen kişi', [['Adı gösterilmez.', `Ortak ${snap.similar.shared} cümlenin %${snap.similar.pct}'inde aynı seçimi yaptınız.`]]);
  if (!withPct.length && !split) block('Sonuçlar', [['Yüzdeler 3 kişi seçtikten sonra görünür.', 'Arkadaşların seçtikçe burası dolacak.']]);
  const h = document.createElement('h3'); h.textContent = 'Seçimlerin'; box.append(h);
  const ul = document.createElement('ul'); ul.className = 'choices';
  for (const i of deck.items.map((x, n) => ({ ...x, n }))) {
    const li = document.createElement('li'), t = document.createElement('span'), g = document.createElement('span'), row = document.createElement('span');
    t.textContent = i.text; g.className = 'muted small'; g.textContent = groupLine(i); row.className = 'row';
    for (const [c, label] of [['yes', 'Evet'], ['no', 'Hayır']]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = i.mine === c ? 'chosen' : '';
      b.onclick = () => run(async () => { if (i.mine === c) return; await api('vote', { deckId: deck.id, item: i.n, choice: c }); await refresh(); status(i.mine ? 'Seçimin değişti; eskisi kayıtta duruyor.' : 'Kaydedildi.'); }, b);
      row.append(b);
    }
    li.append(t, g, row); ul.append(li);
  }
  box.append(ul);
}
async function choose(choice) {
  const deck = snap.decks.find(d => d.id === openDeck), n = Number($('card').dataset.item);
  if (choice === 'skip') { skipped.add(deck.id + ':' + n); renderDeck(); return; }
  await run(async () => {
    $('card').classList.add(choice === 'yes' ? 'gone-right' : 'gone-left');
    await api('vote', { deckId: deck.id, item: n, choice });
    await refresh();
    const item = snap.decks.find(d => d.id === openDeck).items[n];
    status(groupLine(item));
  });
  renderDeck();
}
$('choose-yes').onclick = () => choose('yes');
$('choose-no').onclick = () => choose('no');
$('choose-skip').onclick = () => choose('skip');
$('deck-back').onclick = () => { openDeck = null; renderDecks(); $('deck-list-wrap').hidden = false; $('deck-play').hidden = true; };
$('deck-review').onclick = () => { reviewing = true; renderDeck(); };
(() => {
  const card = $('card'); let x0 = null, dx = 0;
  card.addEventListener('pointerdown', e => { if (busy) return; x0 = e.clientX; dx = 0; card.setPointerCapture(e.pointerId); card.classList.add('dragging'); });
  card.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; card.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`; card.dataset.lean = dx > 40 ? 'yes' : dx < -40 ? 'no' : ''; });
  const end = () => { if (x0 == null) return; x0 = null; card.classList.remove('dragging'); delete card.dataset.lean; if (dx > 90) choose('yes'); else if (dx < -90) choose('no'); else card.style.transform = ''; };
  card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
})();

$('deck-form').onsubmit = e => { e.preventDefault(); run(async () => {
  const items = $('deck-items').value.split('\n').map(x => x.trim()).filter(Boolean);
  await api('create_deck', { title: $('deck-name').value.trim(), items });
  $('deck-name').value = ''; $('deck-items').value = ''; $('deck-form').closest('details').open = false; await refresh(); status('Deste yayımlandı.');
}, $('deck-form').querySelector('button')); };

$('compose').onsubmit = e => { e.preventDefault(); run(async () => {
  const text = $('compose-text').value;
  const q = $('compose-question').checked;
  await api('create_post', { title: titleOf(text), text, topic: q ? QUESTION : 'Akış', subtopic: '', area: 'present', viewType: q ? 'question' : 'position' });
  $('compose-text').value = ''; $('compose-question').checked = false; await refresh(); status('Paylaşıldı.');
}, $('compose').querySelector('button')); };

$('join-form').onsubmit = e => { e.preventDefault(); run(async () => {
  const invite = sessionStorage.getItem('tore-davet');
  if (!invite) throw new Error('Davet bulunamadı. Davet bağlantısını yeniden aç.');
  const name = $('join-name').value.trim();
  if (!name) throw new Error('Görünen adını yaz.');
  me = await deriveIdentity($('join-user').value, $('join-pass').value);
  try { await api('register', { name, bio: '', invite }); }
  catch (err) { if (/zaten kayıtlı/.test(err.message)) throw new Error('Bu kullanıcı adı ve şifreyle zaten bir hesap var. Giriş yap.'); me = null; throw err; }
  await saveIdentity(me);
  sessionStorage.removeItem('tore-davet');
  await enter('Katıldın.');
}, $('join-form').querySelector('button')); };

$('login-form').onsubmit = e => { e.preventDefault(); run(async () => {
  me = await deriveIdentity($('login-user').value, $('login-pass').value);
  try { await refresh(); }
  catch (err) { me = null; if (/davetle kayıt/.test(err.message)) throw new Error('Kullanıcı adı ya da şifre yanlış.'); if (/iptal edilmiş/.test(err.message)) throw new Error('Bu şifre sıfırlandı. Yeni kullanıcı adın ve şifrenle gir.'); throw err; }
  await saveIdentity(me); await enter('Girdin.');
}, $('login-form').querySelector('button')); };
$('show-login').onclick = () => show('login');
$('logout').onclick = () => run(async () => { await idb('readwrite', s => s.delete('ben')); me = null; snap = null; $('logout').hidden = $('invite-open').hidden = $('reset-open').hidden = true; show('login'); });

async function enter(message) {
  // A real navigation after the form lets Chrome offer to save the password.
  history.pushState(null, '', '/');
  show('feed'); await refresh(); poll(); status(message);
}

$('key-form').onsubmit = e => { e.preventDefault(); run(async () => {
  const file = $('key-file').files[0]; if (!file) throw new Error('Anahtar dosyasını seç.');
  let id; try { id = await unlockIdentity(await file.text(), $('key-pass').value); } finally { $('key-pass').value = ''; }
  me = { id: id.id, privateKey: id.privateKey };
  await refresh(); await saveIdentity(me); await enter('Girdin.');
}, $('key-form').querySelector('button')); };

let inviteUrl = '';
$('invite-open').onclick = () => run(async () => {
  const r = await api('create_invite', { label: 'Arkadaş' });
  inviteUrl = `${location.origin}/#davet=${r.code}`;
  $('invite-link').textContent = inviteUrl; $('invite-dialog').showModal();
}, $('invite-open'));
$('invite-share').onclick = async () => {
  try {
    if (navigator.share) await navigator.share({ title: 'töre', text: 'töre\'ye davetlisin:', url: inviteUrl });
    else { await navigator.clipboard.writeText(inviteUrl); status('Bağlantı kopyalandı.'); }
  } catch (e) { if (e?.name !== 'AbortError') status('Paylaşılamadı; bağlantıyı elle kopyala.', true); }
};
$('invite-close').onclick = () => $('invite-dialog').close();

// Founder's reset: a one-time recovery key for a member who forgot the password. Its private
// half goes only into the link (after #, never sent to the server); the member picks a new
// username and password with it and keeps the same account. Nobody sees any password.
const b64url = bytes => toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let resetUrl = '';
$('reset-open').onclick = () => {
  const list = $('reset-member'); list.replaceChildren();
  for (const p of snap.people.filter(p => p.id !== snap.me.id && !p.suspended).sort((a, b) => a.name.localeCompare(b.name, 'tr'))) {
    const o = document.createElement('option'); o.value = p.id; o.textContent = p.name; list.append(o);
  }
  $('reset-make').disabled = !list.options.length; $('reset-empty').hidden = !!list.options.length;
  $('reset-result').hidden = true; $('reset-dialog').showModal();
};
$('reset-make').onclick = () => run(async () => {
  const targetId = $('reset-member').value; if (!targetId) throw new Error('Bir üye seç.');
  const pair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
  const recoveryPublicKey = (await crypto.subtle.exportKey('jwk', pair.publicKey)).x;
  const secret = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const id = crypto.randomUUID();
  const recoverySignature = await signText(pair.privateKey, `tore:recovery-admin:v1\n${targetId}\n${id}`);
  await api('admin_set_recovery_key', { targetId, recoveryPublicKey, recoverySignature }, { id });
  resetUrl = `${location.origin}/#sifirla=${targetId}.${b64url(secret)}`; secret.fill(0);
  $('reset-link').textContent = resetUrl; $('reset-result').hidden = false;
}, $('reset-make'));
$('reset-share').onclick = async () => {
  try {
    if (navigator.share) await navigator.share({ title: 'töre', text: 'töre\'de yeni şifreni bu bağlantıyla belirle:', url: resetUrl });
    else { await navigator.clipboard.writeText(resetUrl); status('Bağlantı kopyalandı.'); }
  } catch (e) { if (e?.name !== 'AbortError') status('Paylaşılamadı; bağlantıyı elle kopyala.', true); }
};
$('reset-close').onclick = () => $('reset-dialog').close();

// Member: open the reset link, choose a new username and password, keep the same account.
$('reset-form').onsubmit = e => { e.preventDefault(); run(async () => {
  const link = sessionStorage.getItem('tore-sifirla') || '';
  const [targetId, secret] = link.split('.');
  if (!targetId || !secret) throw new Error('Sıfırlama bağlantısı bulunamadı. Bağlantıyı yeniden aç.');
  const next = await deriveIdentity($('reset-user').value, $('reset-pass').value);
  let full;
  try { full = await crypto.subtle.importKey('pkcs8', fromB64url(secret), 'Ed25519', true, ['sign']); }
  catch { throw new Error('Sıfırlama bağlantısı bozuk. Bağlantıyı yeniden iste.'); }
  const recovery = { id: (await crypto.subtle.exportKey('jwk', full)).x, privateKey: full };
  const id = crypto.randomUUID();
  const newKeySignature = await signText(next.privateKey, `tore:key-recover:v1\n${targetId}\n${next.id}\n${id}`);
  try { await api('recover_key', { targetId, newPublicKey: next.id, newKeySignature }, { id, signer: recovery }); }
  catch (err) { if (/Kurtarma yetkisi/.test(err.message)) throw new Error('Bu bağlantı kullanılmış ya da yenisi oluşturulmuş. Yeni bağlantı iste.'); throw err; }
  me = next; await saveIdentity(me);
  sessionStorage.removeItem('tore-sifirla');
  await enter('Yeni şifren kaydedildi.');
}, $('reset-form').querySelector('button')); };

let timer = null;
function poll() {
  clearInterval(timer);
  if (document.visibilityState === 'visible' && me && !$('view-feed').hidden) timer = setInterval(() => { if (!busy) refresh().catch(() => {}); }, 45000);
}
document.addEventListener('visibilitychange', () => { poll(); if (document.visibilityState === 'visible' && me && !$('view-feed').hidden && !busy) refresh().catch(() => {}); });

(async () => {
  const invite = new URLSearchParams(location.hash.slice(1)).get('davet');
  if (invite) { sessionStorage.setItem('tore-davet', invite); history.replaceState(null, '', location.pathname); }
  const reset = new URLSearchParams(location.hash.slice(1)).get('sifirla');
  if (reset) { sessionStorage.setItem('tore-sifirla', reset); history.replaceState(null, '', location.pathname); show('reset'); return; }
  try { me = await loadIdentity() || null; } catch { me = null; }
  if (me) {
    show('feed');
    try { await refresh(); }
    catch (e) {
      if (/iptal edilmiş/.test(e.message)) { await idb('readwrite', s => s.delete('ben')); me = null; show('login'); status('Şifren yenilenmiş. Yeni kullanıcı adın ve şifrenle gir.'); }
      else if (!/davetle kayıt/.test(e.message)) status(e.message, true);
      else { await idb('readwrite', s => s.delete('ben')); me = null; show(sessionStorage.getItem('tore-davet') ? 'join' : 'login'); }
    }
  } else show(sessionStorage.getItem('tore-davet') ? 'join' : 'login');
  poll();
})();
