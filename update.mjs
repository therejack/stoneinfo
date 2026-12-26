// hwansoo.top(백업: hwansoo.com) 공개 게시판에서 페트·랭킹·퀘스트를 읽어 site/pets.json, site/live.json 을 새로 만든다.
// 결과가 이상하면 파일을 건드리지 않고 실패로 끝난다(사이트는 이전 데이터를 유지).
import {parseHTML} from 'linkedom';
import {readFileSync, writeFileSync} from 'node:fs';

// 공식 사이트가 열리지 않으면 백업 사이트로 넘어가 이어서 수집한다. SOURCE=backup 이면 백업만 사용(시험용).
const HOSTS = ['https://www.hwansoo.top', 'https://hwansoo.com'];
if (process.env.SOURCE === 'backup') HOSTS.shift();
let host = 0;
const DELAY = +(process.env.DELAY ?? 250);
const wait = ms => new Promise(r => setTimeout(r, ms));
const tx = e => (e ? e.textContent : '').replace(/\s+/g, ' ').trim();
const idOf = a => +((a?.getAttribute('href') || '').match(/wr_id=(\d+)/) || [])[1];

async function load(site, path) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`${site}/bbs/board.php?bo_table=${path}`, {headers: {'user-agent': 'stoneinfo-updater (daily fan site update)'}, signal: AbortSignal.timeout(30000)});
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const html = await r.text(), d = parseHTML(html).document;
      // 점검 안내나 엉뚱한 페이지가 200으로 와도 실패로 본다
      if (!html.includes('bo_table=') || (path === 'pets&page=1' && !d.querySelector('.pets_item'))) throw new Error('게시판 화면이 아님');
      await wait(DELAY);
      return d;
    } catch (e) {
      if (i > 2) throw new Error(`${site} ${path}: ${e.message}`);
      await wait(DELAY * 20);
    }
  }
}

async function get(path) {
  for (;;) {
    const h = host;
    try { return await load(HOSTS[h], path); }
    catch (e) {
      if (host === h) {
        if (h + 1 >= HOSTS.length) throw e;
        host = h + 1;
        console.warn(`${e.message}\n→ 백업 사이트로 전환: ${HOSTS[host]}`);
      }
    }
  }
}

const CATS = [['각성', /각성/], ['환생', /환생|환$|페트환/], ['진화·변종', /진화|변종|변신|페트진|고오다진/], ['필드 포획', /필드|포획|섬 에레보스$|인어의 숲|공간의 탑|지옥던전/], ['쿠폰·복권', /쿠폰|맘쿠|복권|랜덤주머니/], ['상점', /상점|금화|영혼석/], ['레이드·듀얼', /레이드|듀얼|라돈타|전리품|정령왕|무술|지옥문|네메시스 보상/], ['후원·충전', /후원|충전/], ['이벤트', /이벤트|기간|한정|출석|접속|지원|홍보|오류|교환/], ['퀘스트', /퀘스트|코스|퀴즈|오형제|신전|도티|황금|채석장|공룡|마함마|이상한사랑/]];
const cat = (s, n) => (CATS.find(c => c[1].test(s)) || [n.endsWith('(환)') ? '환생' : n.endsWith('(각)') ? '각성' : '기타'])[0];

const pets = [], seen = new Set();
for (let p = 1; p <= 200; p++) {
  const d = await get('pets&page=' + p);
  let added = 0;
  for (const e of d.querySelectorAll('.pets_item')) {
    const a = e.querySelector('a.subject'), id = idOf(a);
    if (!id || seen.has(id)) continue;
    seen.add(id); added++;
    const R = [...e.querySelectorAll('.pet_table tr')].map(r => [...r.children].map(tx));
    const grade = R[4]?.[1] || '', n = tx(a);
    let src = tx(e.querySelector('.detail_pets'));
    if (['', '-', '+', "'"].includes(src)) src = '획득처 미기재';
    const img = (e.querySelector('img')?.getAttribute('src') || '').match(/\/data\/file\/pets\/([\w.-]+)$/)?.[1] || '';
    pets.push({id, n, img, src, cat: cat(src, n),
      el: [...e.querySelectorAll('.level .label')].map(x => tx(x).match(/([지수화풍]).*?(\d+)/)).filter(Boolean).map(m => [m[1], +m[2]]),
      b: (R[1] || []).slice(1).map(Number), g: (R[2] || []).slice(1).map(Number), t: Number(R[3]?.[3]),
      ride: +(R[3]?.[1] === '탑승가능'), grade: grade[0] === '1' ? 1 : grade[0] === '2' ? 2 : 0, top: []});
  }
  if (!added) break;
}
console.log('페트', pets.length);

let dropped = 0;
const queue = [...pets];
await Promise.all([1, 2].map(async () => {
  while (queue.length) {
    const p = queue.shift(), d = await get('pets&wr_id=' + p.id);
    const t = [...d.querySelectorAll('table')].filter(t => !t.querySelector('table') && /닉네임/.test(t.textContent)).pop();
    if (!t) continue;
    for (const r of t.querySelectorAll('tr')) {
      const c = [...r.children].map(tx), v = c.slice(1, 6).map(x => Number(x.replace(/,/g, '')));
      if (c.length < 6 || v.some(x => !Number.isFinite(x))) continue;
      // 예상 능력치의 2.5배를 넘는 기록은 오류로 보고 제외
      if ([0, 1, 2, 3].some(i => v[1 + i] > 2.5 * (p.b[i] + p.g[i] * (v[0] - 1)))) { dropped++; continue; }
      p.top.push([c[0], ...v]);
    }
  }
}));

const quests = [], qs = new Set();
for (let p = 1; p <= 30; p++) {
  const d = await get('quests&page=' + p);
  let added = 0;
  for (const a of d.querySelectorAll('a[href*="bo_table=quests"][href*="wr_id="]')) {
    const id = idOf(a), t = tx(a).replace(/ ?댓글.*$/, '');
    if (t && !qs.has(id)) { qs.add(id); quests.push([id, t]); added++; }
  }
  if (!added) break;
}

const old = JSON.parse(readFileSync('site/live.json', 'utf8'));
const ranks = pets.reduce((a, p) => a + p.top.length, 0);
const nums = (v, n) => v.length === n && v.every(Number.isFinite);
const bad = pets.filter(p => !(p.n && nums(p.b, 4) && nums(p.g, 4) && Number.isFinite(p.t))).map(p => p.id);
const problems = [];
if (pets.length < old.pets * .95) problems.push(`페트 수 ${old.pets} → ${pets.length}`);
if (ranks < old.ranks * .9) problems.push(`랭커 기록 ${old.ranks} → ${ranks}`);
if (quests.length < old.quests.length * .9) problems.push(`퀘스트 수 ${old.quests.length} → ${quests.length}`);
if (bad.length > 5) problems.push('읽지 못한 페트 ' + bad.join(', '));
if (dropped > 30) problems.push('비정상 랭커 기록 ' + dropped);
if (problems.length) { console.error('갱신 중단, 이전 데이터 유지:\n' + problems.join('\n')); process.exit(1); }

const good = pets.filter(p => !bad.includes(p.id));
const live = {source: HOSTS[host], updated: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), pets: good.length, ranks, maxId: Math.max(...good.map(p => p.id)), dropped, raidIds: old.raidIds, quests};
writeFileSync('site/pets.json', '[\n' + good.map(p => JSON.stringify(p)).join(',\n') + '\n]\n');
writeFileSync('site/live.json', JSON.stringify(live) + '\n');
console.log(`완료: ${live.updated}, ${live.source}, 페트 ${live.pets}, 랭커 ${ranks}, 퀘스트 ${quests.length}`);
