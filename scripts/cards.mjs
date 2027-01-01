// Draws the self-updating images on my profile README.
// Usage: node scripts/cards.mjs <output folder>
// With GITHUB_TOKEN set it uses the GitHub API; without it, the public contributions page.
import { mkdir, writeFile } from 'node:fs/promises';

const USER = 'Axenavi';
// In the same order as the icons in the README, which has up to PER_ROW of them in a row.
const PLUGINS = ['DupeSwitch', 'ToolMuseum', 'PunchStore', 'BedPicker', 'VoidRescue', 'TrimmedMobs', 'EasyTakeoff', 'RainGrowth', 'TurtleEggHatcher'];
const PER_ROW = 5;
const COLORS = { PHP: '#8f8fd0', Java: '#ee7f35', HTML: '#d9483b', CSS: '#9a6ad0', JavaScript: '#f2c14e' };
const LEVELS = ['#3a2f66', '#3f6b3a', '#5a8f3a', '#8cc152', '#c8ea8e'];
const out = process.argv[2] ?? 'dist';
const token = process.env.GITHUB_TOKEN;

const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

async function get(url, options = {}) {
  const headers = { 'User-Agent': 'profile-cards', ...options.headers };
  if (token && url.startsWith('https://api.github.com/')) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { ...options, headers, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response;
}
const json = async (url, options) => (await get(url, options)).json();

function card(width, height, title, body, style = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Consolas,Menlo,monospace" shape-rendering="crispEdges"><title>${escape(title)}</title>${style && `<style>${style}</style>`}<rect width="${width}" height="${height}" fill="#1d1a2b"/><rect x="4" y="4" width="${width - 8}" height="${height - 8}" fill="#2b2250"/>${body}</svg>`;
}
const heading = text => `<text x="20" y="34" font-size="16" font-weight="bold" fill="#f2c14e">${escape(text)}</text>`;

function languagesCard(totals) {
  const all = Object.values(totals).reduce((a, b) => a + b, 0);
  const top = Object.entries(totals).sort((a, b) => b[1] - a[1]).slice(0, 6);
  let x = 20;
  let body = heading('Languages');
  top.forEach(([name, size], i) => {
    const share = size / all;
    const color = COLORS[name] ?? '#6db3d9';
    const left = 20 + 190 * (i % 2);
    const y = 84 + 26 * Math.floor(i / 2);
    body += `<rect x="${x.toFixed(1)}" y="48" width="${(360 * share).toFixed(1)}" height="14" fill="${color}"/>`;
    body += `<rect x="${left}" y="${y}" width="12" height="12" fill="${color}"/><text x="${left + 20}" y="${y + 11}" font-size="14" fill="#f3e9d2">${escape(name)} ${(100 * share).toFixed(1)}%</text>`;
    x += 360 * share;
  });
  return card(400, 170, 'Languages in my public repositories', body);
}

function numbersCard(rows) {
  const body = rows.map(([label, value], i) => {
    const y = 62 + 22 * i;
    return `<rect x="20" y="${y - 11}" width="12" height="12" fill="#8cc152"/><text x="40" y="${y}" font-size="14" fill="#f3e9d2">${escape(label)}</text><text x="380" y="${y}" font-size="14" font-weight="bold" text-anchor="end" fill="#f3e9d2">${escape(value)}</text>`;
  }).join('');
  return card(400, 170, 'GitHub numbers', heading('By the numbers') + body);
}

function downloadsCard(downloads) {
  const body = downloads.map(([, count], i) => {
    const x = 410 + 152 * (i - (downloads.length - 1) / 2);
    return `<path d="M${x - 26} 22h6v10h6l-9 10l-9-10h6z" fill="#8cc152"/><text x="${x - 6}" y="39" font-size="18" font-weight="bold" fill="#f3e9d2">${escape(count.toLocaleString('en-US'))}</text>`;
  }).join('');
  return card(820, 62, `Hangar downloads: ${downloads.map(([name, count]) => `${name} ${count}`).join(', ')}`, body);
}

// weeks: up to 53 arrays of { row: 0-6, level: 0-4 }
function snakeCard(weeks) {
  const step = 14.7, left = 21, top = 20, seconds = 0.07;
  const at = (col, row) => [left + col * step, top + row * step];
  const visits = new Map();
  const corners = [[0, ...at(-7, 0)]];
  let time = 7;
  weeks.forEach((_, col) => {
    const rows = col % 2 ? [6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6];
    corners.push([time, ...at(col, rows[0])]);
    rows.forEach((row, i) => visits.set(`${col},${row}`, time + i));
    corners.push([time + 6, ...at(col, rows[6])]);
    time += 7;
  });
  corners.push([time + 5, ...at(weeks.length + 5, weeks.length % 2 ? 6 : 0)]);
  const total = time + 14;
  const percent = t => `${(100 * t / total).toFixed(2)}%`;
  let css = `.s{animation:move ${(total * seconds).toFixed(1)}s linear infinite}@keyframes move{${corners.map(([t, x, y], i) => `${percent(t)}${i === corners.length - 1 ? ',100%' : ''}{transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)}`).join('')}}`;
  let cells = '';
  weeks.forEach((days, col) => days.forEach(({ row, level }) => {
    const [x, y] = at(col, row);
    const name = `c${col}-${row}`;
    if (level) {
      const t = visits.get(`${col},${row}`);
      css += `.${name}{animation:${name} ${(total * seconds).toFixed(1)}s linear infinite}@keyframes ${name}{0%,${percent(t)}{fill:${LEVELS[level]}}${percent(t + 0.2)},98%{fill:${LEVELS[0]}}100%{fill:${LEVELS[level]}}}`;
    }
    cells += `<rect${level ? ` class="${name}"` : ''} x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="11" height="11" fill="${LEVELS[level]}"/>`;
  }));
  css += '@media(prefers-reduced-motion:reduce){*{animation:none!important}.s{display:none}}';
  const body = [4, 3, 2, 1, 0].map(i => `<g class="s" style="animation-delay:${(i * seconds).toFixed(2)}s;transform:translate(-100px,0)"><rect width="11" height="11" fill="${i ? '#ee7f35' : '#f2c14e'}"/>${i ? '' : '<rect x="2" y="3" width="2" height="3" fill="#1d1a2b"/><rect x="7" y="3" width="2" height="3" fill="#1d1a2b"/>'}</g>`).join('');
  return card(820, 140, 'A snake eating my contribution graph', cells + body, css);
}

async function contributions() {
  if (token) {
    const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{weekday contributionLevel}}}}}}`;
    const names = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
    const { data, errors } = await json('https://api.github.com/graphql', { method: 'POST', body: JSON.stringify({ query, variables: { login: USER } }) });
    if (errors) throw new Error(JSON.stringify(errors));
    return data.user.contributionsCollection.contributionCalendar.weeks
      .map(week => week.contributionDays.map(day => ({ row: day.weekday, level: names.indexOf(day.contributionLevel) })));
  }
  const html = await (await get(`https://github.com/users/${USER}/contributions`)).text();
  const weeks = [];
  for (const [tag] of html.matchAll(/<td[^>]*ContributionCalendar-day[^>]*>/g)) {
    const id = tag.match(/contribution-day-component-(\d)-(\d+)/);
    const level = tag.match(/data-level="(\d)"/);
    if (id && level) (weeks[Number(id[2])] ??= []).push({ row: Number(id[1]), level: Number(level[1]) });
  }
  return weeks;
}

const [user, repos, commits, weeks, ...downloads] = await Promise.all([
  json(`https://api.github.com/users/${USER}`),
  json(`https://api.github.com/users/${USER}/repos?per_page=100`),
  json(`https://api.github.com/search/commits?q=author:${USER}&per_page=1`),
  contributions(),
  ...PLUGINS.map(async name => [name, (await json(`https://hangar.papermc.io/api/v1/projects/${name}`)).stats.downloads]),
]);
if (weeks.length < 50) throw new Error(`Only found ${weeks.length} weeks of contributions`);

const own = repos.filter(repo => !repo.fork);
const totals = {};
for (const languages of await Promise.all(own.filter(repo => repo.name !== USER).map(repo => json(repo.languages_url)))) {
  for (const [name, size] of Object.entries(languages)) totals[name] = (totals[name] ?? 0) + size;
}

await mkdir(out, { recursive: true });
await Promise.all([
  writeFile(`${out}/languages.svg`, languagesCard(totals)),
  writeFile(`${out}/numbers.svg`, numbersCard([
    ['Public repositories', user.public_repos],
    ['Minecraft plugins', own.filter(repo => ['Java', 'PHP'].includes(repo.language)).length],
    ['Commits', commits.total_count],
    ['Hangar downloads', downloads.reduce((sum, [, count]) => sum + count, 0)],
    ['On GitHub since', user.created_at.slice(0, 4)],
  ])),
  ...Array.from({ length: Math.ceil(downloads.length / PER_ROW) }, (_, row) =>
    writeFile(`${out}/downloads-${row + 1}.svg`, downloadsCard(downloads.slice(row * PER_ROW, (row + 1) * PER_ROW)))),
  writeFile(`${out}/snake.svg`, snakeCard(weeks)),
]);
console.log(`Drew the cards from ${own.length} repositories and ${weeks.length} weeks`);
