// Gera as artes do perfil em assets/. Sem dependências: roda só com Node 20+.
//   node scripts/perfil.mjs            busca os dados no GitHub e redesenha tudo
//   node scripts/perfil.mjs --offline  redesenha usando assets/dados.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(RAIZ, 'assets');
const { pesos, icones } = JSON.parse(fs.readFileSync(path.join(RAIZ, 'scripts/glifos.json'), 'utf8'));

// ───────────── O que você pode querer mudar ─────────────
const USUARIO = 'Italodutraa';
const NOME = 'Italo Dutra';
const FRASE = 'Desenvolvedor full stack com TypeScript';
// Piso mostrado enquanto o GitHub não libera a contagem real de PRs
// (a conquista Pull Shark x2 é dada a partir de 16 PRs com merge).
const PRS_MINIMO = 16;

const TEMAS = {
  escuro: { tinta: '#F4EEF2', suave: '#A3A9B5', linha: '#2B313B', vazio: '#1C222B', n: ['#7A2C5F', '#B23A80', '#E0529D', '#FF9CCB'], pr: '#4FBF8B', outro: '#4A5261' },
  claro: { tinta: '#2A1424', suave: '#626A76', linha: '#D9DDE3', vazio: '#E9ECF0', n: ['#F3B4D2', '#E27AAE', '#C53A84', '#8A1F5B'], pr: '#1F8A5B', outro: '#B4BBC6' },
};
// Cores das cenas dos projetos (iguais nos dois temas)
const C = { ameixa: '#3B1531', rosa: '#C93A85', rosaClaro: '#FFB3D6', folha: '#1E5C47', folhaClara: '#5FC495', creme: '#F1E3C6', areia: '#DCC79C', sol: '#F5B955', ceu: '#F7D9A4', papel: '#FFFaf0', lago: '#4C93B0' };
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// ───────────── Ferramentas de desenho ─────────────
const r = (n) => Math.round(n * 100) / 100;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const larg = (s, t, p = 500) => { let x = 0; [...s].forEach((c, i) => { x += (pesos[p].g[c]?.[0] ?? 300) + (pesos[p].kern[c + s[i + 1]] ?? 0); }); return (x * t) / 1000; };
/** Texto em curvas: aparece igual em qualquer aparelho, sem depender de fonte instalada. */
function texto(s, x, y, t, cor, { p = 500, a = 'i' } = {}) {
  s = String(s);
  const w = larg(s, t, p), k = t / 1000;
  let cx = a === 'f' ? x - w : a === 'm' ? x - w / 2 : x, d = '';
  [...s].forEach((c, i) => {
    const g = pesos[p].g[c];
    if (g) d += g[1].replace(/([MLCQZ])([^MLCQZ]*)/g, (_, m, n) => m + n.trim().split(/\s+/).filter(Boolean).map((v, j) => Math.round((j % 2 ? y + v * k : cx + v * k) * 10) / 10).join(' '));
    cx += ((g?.[0] ?? 300) + (pesos[p].kern[c + s[i + 1]] ?? 0)) * k;
  });
  return `<path fill="${cor}" d="${d}"/>`;
}
const ret = (x, y, w, h, cor, rx = 0, mais = '') => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${rx ? ` rx="${rx}"` : ''} fill="${cor}" ${mais}/>`;
const pol = (pts, cor, mais = '') => `<path d="M${pts.map((p) => `${r(p[0])} ${r(p[1])}`).join('L')}Z" fill="${cor}" ${mais}/>`;
const tom = (hex, f) => '#' + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f).toString(16).padStart(2, '0'); }).join('');
const svg = (w, h, titulo, corpo, css = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(titulo)}"><title>${esc(titulo)}</title>${css ? `<style>${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>` : ''}${corpo}</svg>\n`;
const CRESCE = '.c{transform-box:fill-box;transform-origin:50% 100%;animation:c .7s cubic-bezier(.2,.9,.3,1) both}@keyframes c{from{transform:scaleY(.02)}}';
const mil = (n) => Number(n).toLocaleString('pt-BR');
const dataBR = (iso) => `${+iso.slice(8)} de ${['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][+iso.slice(5, 7) - 1]}`;

// ───────────── Dados ─────────────
async function buscar() {
  const meu = process.env.PERFIL_TOKEN, token = meu || process.env.GITHUB_TOKEN;
  if (!token) throw new Error('Defina GITHUB_TOKEN ou PERFIL_TOKEN.');
  const gql = async (query, variables) => {
    const res = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': USUARIO }, body: JSON.stringify({ query, variables }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.errors || !j.data?.user) throw new Error(`GitHub respondeu ${res.status}: ${JSON.stringify(j.errors ?? j).slice(0, 400)}`);
    return j.data.user;
  };
  const hoje = new Date(), ano = hoje.getUTCFullYear(), mes = hoje.getUTCMonth();
  const janelas = Array.from({ length: 12 }, (_, i) => [new Date(Date.UTC(ano, mes - 11 + i, 1)), new Date(Math.min(Date.UTC(ano, mes - 10 + i, 1) - 1000, +hoje))]);
  const u = await gql(`query($l:String!){user(login:$l){
    cal:contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}
    prs:pullRequests{totalCount} feitas:pullRequests(states:MERGED){totalCount}
    repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){nodes{name languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}}}
  }}`, { l: USUARIO });
  for (let i = 0; i < 12; i += 4) Object.assign(u, await gql(`query($l:String!){user(login:$l){${janelas.slice(i, i + 4).map(([a, b], j) => `m${i + j}:contributionsCollection(from:"${a.toISOString()}",to:"${b.toISOString()}"){totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions totalRepositoryContributions restrictedContributionsCount}`).join(' ')}}}`, { l: USUARIO }));
  const meses = janelas.map(([a], i) => { const m = u['m' + i]; return { mes: a.toISOString().slice(0, 7), commits: m.totalCommitContributions, prs: m.totalPullRequestContributions, outros: m.totalIssueContributions + m.totalPullRequestReviewContributions + m.totalRepositoryContributions, privadas: m.restrictedContributionsCount }; });
  const soma = {}; let tot = 0;
  for (const n of u.repositories.nodes) if (n.name?.toLowerCase() !== USUARIO.toLowerCase()) for (const e of n.languages.edges) { soma[e.node.name] = (soma[e.node.name] ?? 0) + e.size; tot += e.size; }
  const cal = u.cal.contributionCalendar;
  return {
    atualizado: hoje.toISOString().slice(0, 10), total: cal.totalContributions,
    dias: cal.weeks.flatMap((w) => w.contributionDays.map((d) => [d.date, d.contributionCount])),
    meses, prs: { abertas: u.prs.totalCount, feitas: u.feitas.totalCount },
    linguagens: Object.entries(soma).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, s]) => [n, r((s / tot) * 100)]),
  };
}

// ───────────── Topo: um ano de contribuições em relevo ─────────────
function topo(d, t) {
  const W = 840, H = 452, a = 13.6, b = 3.9, c = 9.4, e = 6.6, f = 0.84;
  const ox = 6, oy = 384;
  const max = Math.max(1, ...d.dias.map((x) => x[1]));
  const ord = d.dias.map((x) => x[1]).filter(Boolean).sort((x, y) => x - y), q = (k) => ord[Math.floor(ord.length * k)] ?? 1;
  const nivel = (n) => (n <= q(0.3) ? 0 : n <= q(0.6) ? 1 : n <= q(0.9) ? 2 : 3);
  const ini = new Date(d.dias[0][0] + 'T00:00Z'), desl = ini.getUTCDay();
  const cel = d.dias.map(([dt, n], i) => ({ dt, n, s: Math.floor((i + desl) / 7), dia: (i + desl) % 7 })).sort((x, y) => y.s - x.s || x.dia - y.dia);
  let chao = '', torres = '';
  for (const { n, s, dia } of cel) {
    const x = ox + s * a + dia * c, y = oy - s * b + dia * e;
    const A = [x, y], B = [x + a * f, y - b * f], D = [x + c * f, y + e * f], E = [x + (a + c) * f, y + (e - b) * f];
    if (!n) { chao += pol([A, B, E, D], t.vazio); continue; }
    const h = 5 + Math.sqrt(n / max) * 118, cor = t.n[nivel(n)], up = ([px, py]) => [px, py - h];
    torres += `<g class="c" style="animation-delay:${r(0.1 + s * 0.022)}s">${pol([A, D, up(D), up(A)], tom(cor, -0.42))}${pol([D, E, up(E), up(D)], tom(cor, -0.2))}${pol([up(A), up(B), up(E), up(D)], cor)}</g>`;
  }
  let meses = '', ant = -1;
  for (const { dt, s, dia } of [...cel].reverse()) {
    const m = +dt.slice(5, 7) - 1;
    if (dia !== 0 || m === ant || +dt.slice(8) > 7) continue;
    ant = m;
    meses += texto(MES[m], ox + s * a + 7 * c + 5, oy - s * b + 7 * e + 13, 13, t.suave);
  }
  const pico = d.dias.reduce((x, y) => (y[1] > x[1] ? y : x));
  const corpo = texto(NOME, -4, 82, 98, t.tinta, { p: 800 }) + texto(FRASE, 1, 124, 25, t.suave) + chao + torres + meses
    + texto(`${mil(d.total)} contribuições em um ano`, W - 2, H - 45, 25, t.tinta, { p: 800, a: 'f' })
    + texto(`Cada torre é um dia. A mais alta: ${pico[1]}, em ${dataBR(pico[0])}.`, W - 2, H - 19, 16, t.suave, { a: 'f' });
  return svg(W, H, `${NOME}, ${FRASE}. ${mil(d.total)} contribuições no último ano, um bloco por dia.`, corpo, CRESCE);
}

// ───────────── Commits e pull requests ─────────────
function atividade(d, t) {
  const W = 840, H = 372;
  const porMes = {}; for (const [dt, n] of d.dias) porMes[dt.slice(0, 7)] = (porMes[dt.slice(0, 7)] ?? 0) + n;
  // Só separa commits de PRs quando o GitHub realmente mostra a maior parte da atividade.
  const m = d.meses, soma = (k) => (m ?? []).reduce((x, y) => x + y[k], 0);
  const detalhado = !!m && soma('commits') + soma('prs') > soma('privadas');
  const serie = detalhado ? m.map((x) => ({ mes: x.mes, partes: [[x.commits, t.n[2]], [x.prs, t.pr], [x.outros + x.privadas, t.outro]] }))
    : Object.keys(porMes).sort().slice(-12).map((k) => ({ mes: k, partes: [[porMes[k], t.n[2]]] }));
  const tot = (s) => s.partes.reduce((x, p) => x + p[0], 0), max = Math.max(1, ...serie.map(tot));
  const base = 236, alt = 158, passo = 46, lb = 32; let g = '';
  if (detalhado) { let x = 0; for (const [n, cor] of [['Commits', t.n[2]], ['Pull requests', t.pr], ['Outras', t.outro]]) { g += ret(x, 5, 14, 14, cor, 3) + texto(n, x + 21, 18, 16, t.tinta); x += 21 + larg(n, 16) + 24; } }
  else g += texto('Contribuições por mês', 0, 18, 18, t.tinta, { p: 800 }) + texto('commits, PRs, reviews e issues', larg('Contribuições por mês', 18, 800) + 10, 18, 15, t.suave);
  serie.forEach((s, i) => {
    const x = i * passo, T = tot(s); let y = base, bl = '';
    for (const [n, cor] of s.partes) { if (!n) continue; const h = Math.max(2, (n / max) * alt); y -= h; bl += ret(x, y, lb, h, cor); }
    g += `<g class="c" style="animation-delay:${r(i * 0.05)}s">${bl}</g>`;
    if (T) g += texto(mil(T), x + lb / 2, y - 8, 15, t.tinta, { p: 800, a: 'm' }); else g += ret(x, base - 2, lb, 2, t.linha);
    g += texto(MES[+s.mes.slice(5) - 1], x + lb / 2, base + 21, 15, t.suave, { a: 'm' });
  });
  let ativos = 0, seq = 0, melhor = 0; const sem = Array(7).fill(0);
  for (const [dt, n] of d.dias) { if (n) { ativos++; seq++; melhor = Math.max(melhor, seq); } else seq = 0; sem[new Date(dt + 'T00:00Z').getUTCDay()] += n; }
  const real = detalhado && d.prs, feitas = real ? mil(d.prs.feitas) : `${PRS_MINIMO}+`;
  const linhas = [[feitas, 'PRs com merge', t.pr], ...(detalhado ? [[mil(soma('commits')), 'commits em 12 meses', t.n[2]]] : []), [ativos, 'dias com código no ano', t.tinta], [melhor, 'dias seguidos, o recorde', t.tinta]];
  const x0 = 604, ph = 236 / linhas.length;
  const [tn, yn, yr] = linhas.length > 3 ? [30, 29, 48] : [38, 46, 68];
  linhas.forEach(([n, rot, cor], i) => { const y = i * ph; if (i) g += ret(x0, y, W - x0, 1, t.linha); g += texto(n, x0, y + yn, tn, cor, { p: 800 }) + texto(rot, x0, y + yr, 16, t.suave); });
  // Linguagens dos repositórios públicos
  const ly = 300, ls = d.linguagens.slice(0, 4), resto = Math.max(0, 100 - ls.reduce((x, l) => x + l[1], 0));
  const cores = [t.n[2], C.sol, t.pr, C.lago, t.outro], todas = resto > 0.5 ? [...ls, ['Outras', resto]] : ls; let lx = 0, tx = 0;
  g += `<clipPath id="l"><rect x="0" y="${ly}" width="${W}" height="14" rx="7"/></clipPath><g clip-path="url(#l)">`;
  todas.forEach(([, p], i) => { const w = (p / 100) * W; g += ret(lx, ly, Math.max(0, w - 2), 14, cores[i]); lx += w; });
  g += '</g>';
  todas.forEach(([n, p], i) => { const rot = `${n} ${r(Math.round(p))}%`; g += `<circle cx="${r(tx + 6)}" cy="${ly + 39}" r="6" fill="${cores[i]}"/>` + texto(rot, tx + 19, ly + 45, 16, t.tinta); tx += 19 + larg(rot, 16) + 26; });
  return svg(W, H - 18, detalhado ? 'Commits e pull requests por mês, com recordes e linguagens' : 'Contribuições por mês, PRs com merge, recordes e linguagens', g, CRESCE);
}

// ───────────── Tecnologias ─────────────
function stack(t) {
  const W = 840, linhas = [['Front-end', ['React', 'Next.js', 'Tailwind', 'Vite']], ['Back-end', ['Node.js', 'Express', 'NestJS', 'PHP']], ['Dados', ['PostgreSQL', 'MongoDB', 'Prisma']], ['Base', ['TypeScript', 'JavaScript', 'Python', 'Docker']]];
  let g = '';
  linhas.forEach(([n, itens], i) => {
    const y = i * 58; if (i) g += ret(0, y, W, 1, t.linha);
    g += texto(n, 0, y + 37, 19, t.n[2], { p: 800 });
    itens.forEach((k, j) => { const x = 150 + j * 175; g += `<path transform="translate(${x} ${y + 17}) scale(1.08)" fill="${t.tinta}" d="${icones[k]}"/>` + texto(k, x + 37, y + 37, 19, t.tinta); });
  });
  return svg(W, 58 * 4, 'Tecnologias: ' + linhas.map(([n, i]) => `${n}: ${i.join(', ')}`).join('. '), g);
}

// ───────────── Cenas dos projetos ─────────────
const LG = 410, AC = 216;
function cartao(w, titulo, linhas, tec, cena, t) {
  const h = AC + 44 + linhas.length * 23 + 36;
  let g = `<clipPath id="k"><rect width="${w}" height="${AC}" rx="10"/></clipPath><g clip-path="url(#k)">${cena}</g>` + texto(titulo, 0, AC + 37, 25, t.tinta, { p: 800 });
  linhas.forEach((l, i) => { g += texto(l, 0, AC + 64 + i * 23, 17, t.suave); });
  g += texto(tec, 0, AC + 66 + linhas.length * 23, 16, t.n[2]);
  return svg(w, h, `${titulo}. ${linhas.join(' ')} ${tec}`, g);
}
function cenaLastro() {
  const tit = [['Embalarte', 'conta bancária trocada', 0], ['Frete avulso', 'já foi pago', 0], ['Flexcase', 'pedido, nota e banco conferem', 1], ['Pigmentos Aquarela', 'boleto falso', 0]];
  let g = ret(0, 0, 840, AC, C.ameixa);
  tit.forEach(([n, m, ok], i) => {
    const y = 20 + i * 46, x = 28;
    g += ret(x, y, 498, 38, ok ? C.papel : C.rosa, 5) + texto(n, x + 16, y + 25, 17, ok ? C.ameixa : '#fff', { p: 800 }) + texto(m, x + 186, y + 25, 16, ok ? '#6B4A60' : '#FFE1EF');
    const cx = x + 474, cy = y + 19;
    g += ok ? `<path d="M${cx - 8} ${cy}l6 6 11-12" fill="none" stroke="${C.folha}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>` : ret(cx - 7, cy - 8, 5, 16, '#fff', 1.5) + ret(cx + 2, cy - 8, 5, 16, '#fff', 1.5);
  });
  return g + texto('R$ 648 mil', 566, 92, 46, C.rosaClaro, { p: 800 }) + texto('em pagamentos indevidos', 568, 122, 18, C.creme) + texto('barrados na simulação', 568, 145, 18, C.creme);
}
const estrela = (cx, cy, R, cor) => pol(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? R * 0.45 : R; return [cx + q * Math.cos(a), cy + q * Math.sin(a)]; }), cor, `stroke="${cor}" stroke-width="3" stroke-linejoin="round"`);
function cenaJogos() {
  let g = ret(0, 0, LG, AC, C.rosa);
  // controle
  g += `<path d="M118 62h174c44 0 66 40 70 82 3 36-34 48-58 20l-18-21H124l-18 21c-24 28-61 16-58-20 4-42 26-82 70-82Z" fill="${C.creme}"/>`;
  g += ret(112, 88, 14, 42, C.ameixa, 3) + ret(98, 102, 42, 14, C.ameixa, 3);
  for (const [x, y, c] of [[288, 91, C.folha], [288, 127, C.rosa], [270, 109, C.sol], [306, 109, C.lago]]) g += `<circle cx="${x}" cy="${y}" r="8.5" fill="${c}"/>`;
  for (let i = 0; i < 5; i++) g += estrela(133 + i * 36, 34, 13, i < 4 ? C.sol : tom(C.rosa, -0.35));
  return g;
}
function cenaPraca() {
  // mundo em blocos: x para a direita, z para a frente, y para cima
  const p = (x, y, z) => [213 + (x - z) * 13, 99 + (x + z) * 6.5 - y * 13];
  const bloco = (x, y, z, w, h, d, cor) => pol([p(x, y + h, z), p(x + w, y + h, z), p(x + w, y + h, z + d), p(x, y + h, z + d)], tom(cor, 0.14)) + pol([p(x, y, z + d), p(x + w, y, z + d), p(x + w, y + h, z + d), p(x, y + h, z + d)], cor) + pol([p(x + w, y, z), p(x + w, y, z + d), p(x + w, y + h, z + d), p(x + w, y + h, z)], tom(cor, -0.24));
  const arvore = (x, z, k = 1) => bloco(x - 0.18, 0, z - 0.18, 0.36, 0.9 * k, 0.36, '#7A4E2E') + [[0.8, 1.35], [1.7, 1.05], [2.5, 0.7]].map(([y, R]) => { const T = p(x, (y + 1.3) * k, z), e = p(x - R * k, y * k, z + R * k * 0.2), f = p(x + R * k * 0.35, y * k - 0.1, z + R * k), q = p(x + R * k, y * k, z - R * k * 0.2); return pol([T, e, f], '#2F8060') + pol([T, f, q], C.folha); }).join('');
  let g = ret(0, 0, LG, AC, C.sol) + `<circle cx="322" cy="50" r="27" fill="${C.papel}"/>`;
  g += pol([p(-6, 0, -4), p(8, 0, -4), p(8, 0, 7.5), p(-6, 0, 7.5)], '#8CB56A') + pol([p(-6, 0, 7.5), p(8, 0, 7.5), p(8, -1, 7.5), p(-6, -1, 7.5)], '#6B8F4E') + pol([p(8, 0, -4), p(8, 0, 7.5), p(8, -1, 7.5), p(8, -1, -4)], '#557540');
  g += pol([p(-6, 0, 2.2), p(8, 0, 2.2), p(8, 0, 4), p(-6, 0, 4)], C.creme) + pol([p(0.6, 0, -4), p(2.4, 0, -4), p(2.4, 0, 7.5), p(0.6, 0, 7.5)], C.creme);
  g += pol([p(3.5, 0, 4.9), p(5, 0, 4.6), p(6.8, 0, 4.9), p(7.3, 0, 6), p(6, 0, 6.9), p(4.2, 0, 6.8), p(3.2, 0, 5.8)], C.lago);
  g += arvore(-4.8, -2.4) + arvore(-1.6, -2.8, 0.85) + arvore(6.9, -2.6) + arvore(4.3, -1.4, 0.8);
  g += bloco(0.6, 0, 2.2, 1.8, 0.5, 1.8, '#C9BBA0') + bloco(0.95, 0.5, 2.55, 1.1, 1.5, 1.1, '#DDD0B6') + bloco(1.25, 2, 2.85, 0.5, 1.2, 0.5, '#8E8674');
  g += arvore(-4.9, 6.3, 0.9) + bloco(-3.4, 0, 4.9, 2.4, 1.3, 1.5, C.rosa) + bloco(-3.6, 1.3, 4.7, 2.8, 0.25, 1.9, C.papel);
  // personagem em blocos
  g += bloco(1.2, 0, 5.8, 0.32, 0.8, 0.4, '#2E4A8F') + bloco(1.56, 0, 5.8, 0.32, 0.8, 0.4, '#2E4A8F') + bloco(1.1, 0.8, 5.75, 0.9, 0.95, 0.5, C.rosa) + bloco(1.2, 1.75, 5.7, 0.7, 0.7, 0.6, '#E0AC82') + bloco(1.17, 2.3, 5.67, 0.76, 0.2, 0.66, '#3A2418');
  return g;
}
function cenaKit() {
  const n = [[62, 60, 0], [138, 146, 1], [168, 48, 1], [262, 72, 1], [234, 164, 1], [340, 40, 0], [352, 140, 0], [56, 172, 0], [312, 186, 0]];
  const L = (a, b, cor, w) => `<path d="M${n[a][0]} ${n[a][1]}L${n[b][0]} ${n[b][1]}" stroke="${cor}" stroke-width="${w}"/>`;
  let g = ret(0, 0, LG, AC, C.folha);
  for (const [a, b] of [[0, 1], [0, 2], [1, 7], [3, 5], [3, 6], [4, 8], [6, 8], [5, 6], [0, 7], [4, 6]]) g += L(a, b, '#3F8068', 2);
  for (const [a, b, w] of [[1, 2, 7], [2, 3, 5], [3, 4, 8], [1, 4, 5], [2, 4, 3], [1, 3, 3]]) g += L(a, b, C.rosaClaro, w);
  const caixa = (x, y, s, cor, fita) => ret(x - s, y - s, 2 * s, 2 * s, cor, 4) + ret(x - 3.5, y - s, 7, 2 * s, fita) + ret(x - s, y - s * 0.35, 2 * s, 7, fita) + `<path d="M${x} ${y - s}c-14-15-20 0 0 0c20 0 14-15 0 0" fill="none" stroke="${fita}" stroke-width="4"/>`;
  for (const [x, y, s] of n) g += s ? caixa(x, y, 21, C.creme, C.rosa) : ret(x - 13, y - 13, 26, 26, '#3F8068', 4);
  return g;
}
function cenaChamados() {
  let g = ret(0, 0, LG, AC, C.creme);
  [['Aberto', C.rosa, [54, 40]], ['Em andamento', C.sol, [62]], ['Fechado', C.folhaClara, [40, 40, 40]]].forEach(([nome, cor, cs], i) => {
    const x = 20 + i * 126, w = 116; let y = 56;
    g += texto(nome, x, 38, 16, C.ameixa, { p: 800 }) + ret(x, 46, w, 3, C.areia);
    cs.forEach((h, j) => { g += ret(x, y + 4, w, h, C.papel, 5) + ret(x, y + 4, 6, h, cor, 2) + ret(x + 17, y + 15, [74, 58, 82][(i + j) % 3], 6, '#A58E9B', 3) + (h > 36 ? ret(x + 17, y + 27, [48, 66, 40][(i + j) % 3], 6, '#DACDD3', 3) : ''); y += h + 9; });
  });
  return g;
}

// ───────────── Execução ─────────────
const arqDados = path.join(ASSETS, 'dados.json');
let dados;
if (process.argv.includes('--offline')) dados = JSON.parse(fs.readFileSync(arqDados, 'utf8'));
else { dados = await buscar(); fs.writeFileSync(arqDados, JSON.stringify(dados)); }
for (const [nome, t] of Object.entries(TEMAS)) {
  const artes = {
    topo: topo(dados, t), atividade: atividade(dados, t), stack: stack(t),
    'projeto-golastro': cartao(840, 'GoLastro', ['Confere cada pagamento antes de o dinheiro sair, com regras, agentes de IA e aprovação humana.', 'Feito no hackathon GoHACKS, com dados fictícios.'], 'Next.js, React, TypeScript e Tailwind', cenaLastro(), t),
    'projeto-jogos': cartao(LG, 'API de avaliação de jogos', ['Login com JWT, avaliações por usuário', 'e média de notas em tempo real.'], 'TypeScript, Express, Prisma e PostgreSQL', cenaJogos(), t),
    'projeto-praca': cartao(LG, 'Praça Aurino Estácio em 3D', ['Uma praça para explorar a pé, com lago,', 'árvores e personagem em blocos.'], 'Python e OpenGL', cenaPraca(), t),
    'projeto-kit': cartao(LG, 'Kit de Natal com GRASP', ['Escolhe os produtos que mais combinam', 'sem estourar o orçamento.'], 'Python, NumPy e Pandas', cenaKit(), t),
    'projeto-chamados': cartao(LG, 'Sistema de chamados', ['Abre, acompanha e fecha chamados,', 'com prazo e status.'], 'React e PHP', cenaChamados(), t),
  };
  for (const [a, s] of Object.entries(artes)) fs.writeFileSync(path.join(ASSETS, `${a}-${nome}.svg`), s);
}
console.log(`Artes prontas: ${dados.total} contribuições, atualizado em ${dados.atualizado}.`);
