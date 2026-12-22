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
  escuro: { tinta: '#EEF2F8', suave: '#9AA5B5', linha: '#2A313C', vazio: '#1A212B', n: ['#164A8C', '#1F6FEB', '#4C9AFF', '#A9D1FF'], pr: '#3FB97A', outro: '#4A5463' },
  claro: { tinta: '#12233D', suave: '#5C6878', linha: '#D8DEE6', vazio: '#E8ECF1', n: ['#A9CDFA', '#5E9EF0', '#2563C9', '#123A80'], pr: '#1B8A54', outro: '#B1BAC6' },
};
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
  const cores = [t.n[2], '#F2B33D', t.pr, '#8B7CF0', t.outro], todas = resto > 0.5 ? [...ls, ['Outras', resto]] : ls; let lx = 0, tx = 0;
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

// ───────────── Projetos: imagem + descrição ─────────────
function cartao(w, alt, arquivo, titulo, linhas, tec, t) {
  const h = alt + 44 + linhas.length * 23 + 36;
  const img = fs.readFileSync(path.join(ASSETS, 'projetos', arquivo)).toString('base64');
  let g = `<clipPath id="k"><rect width="${w}" height="${alt}" rx="8"/></clipPath><image clip-path="url(#k)" width="${w}" height="${alt}" preserveAspectRatio="xMidYMid slice" href="data:image/webp;base64,${img}"/>` + texto(titulo, 0, alt + 37, 25, t.tinta, { p: 800 });
  linhas.forEach((l, i) => { g += texto(l, 0, alt + 64 + i * 23, 17, t.suave); });
  return svg(w, h, `${titulo}. ${linhas.join(' ')} ${tec}`, g + texto(tec, 0, alt + 66 + linhas.length * 23, 16, t.n[2]));
}

// ───────────── Execução ─────────────
const arqDados = path.join(ASSETS, 'dados.json');
let dados;
if (process.argv.includes('--offline')) dados = JSON.parse(fs.readFileSync(arqDados, 'utf8'));
else { dados = await buscar(); fs.writeFileSync(arqDados, JSON.stringify(dados)); }
for (const [nome, t] of Object.entries(TEMAS)) {
  const artes = {
    topo: topo(dados, t), atividade: atividade(dados, t), stack: stack(t),
    'projeto-golastro': cartao(840, 410, 'golastro.webp', 'GoLastro', ['Confere cada pagamento antes de o dinheiro sair, com regras, agentes de IA e aprovação humana.', 'Feito no hackathon GoHACKS, com dados fictícios.'], 'Next.js, React, TypeScript e Tailwind', t),
    'projeto-jogos': cartao(413, 258, 'jogos.webp', 'API de avaliação de jogos', ['Login com JWT, avaliações por usuário', 'e média de notas em tempo real.'], 'TypeScript, Express, Prisma e PostgreSQL', t),
    'projeto-praca': cartao(413, 258, 'praca.webp', 'Praça Aurino Estácio em 3D', ['Uma praça para explorar com um', 'personagem em blocos.'], 'Python e OpenGL', t),
    'projeto-chamados': cartao(413, 258, 'chamados.webp', 'Sistema de chamados', ['Abre, acompanha e fecha chamados,', 'com prazo, status e painel.'], 'React e PHP', t),
    'projeto-kit': cartao(413, 258, 'kit.webp', 'Kit de Natal com GRASP', ['Escolhe os produtos que mais combinam', 'sem estourar o orçamento.'], 'Python, NumPy e Pandas', t),
  };
  for (const [a, s] of Object.entries(artes)) fs.writeFileSync(path.join(ASSETS, `${a}-${nome}.svg`), s);
}
console.log(`Artes prontas: ${dados.total} contribuições, atualizado em ${dados.atualizado}.`);
