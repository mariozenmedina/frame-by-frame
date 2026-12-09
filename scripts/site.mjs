import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { Marked } from 'marked';
import { build, createServer, preview } from 'vite';
import { layout, escapeHtml } from '../site/layout.mjs';
import { home } from '../site/home.mjs';

const root = resolve(import.meta.dirname, '..');
const generated = resolve(root, '.cache/site-source');
const output = resolve(root, 'dist-site');
const walk = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(resolve(directory, entry.name)) : [resolve(directory, entry.name)],
  );
const posix = (path) => path.replaceAll('\\', '/');
const documents = [
  ...walk(resolve(root, 'docs')),
  ...[
    'README.md',
    'CONTRIBUTING.md',
    'GOVERNANCE.md',
    'SUPPORT.md',
    'SECURITY.md',
    'CODE_OF_CONDUCT.md',
    'CHANGELOG.md',
  ].map((file) => resolve(root, file)),
].filter((file) => file.endsWith('.md'));
const pages = documents.map((file) => {
  const markdown = readFileSync(file, 'utf8');
  return {
    file,
    markdown,
    title: markdown.match(/^# (.+)$/mu)?.[1] ?? 'Documentation',
    url: posix(relative(root, file)).replace(/\.md$/u, '.html'),
  };
});
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]*>/gu, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/gu, '-');
const revision = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
  cwd: root,
  encoding: 'utf8',
}).trim();
const groups = [
  ['Start here', ['docs/README.html', 'docs/recipes/']],
  ['API reference', ['docs/api/']],
  ['Guides', ['docs/guides/']],
  [
    'Project',
    [
      'docs/troubleshooting.html',
      'docs/v1-acceptance.html',
      'docs/browser-validation-results.html',
      'CONTRIBUTING.html',
      'GOVERNANCE.html',
      'SUPPORT.html',
      'SECURITY.html',
    ],
  ],
  ['Decisions & releases', ['docs/decisions/', 'docs/releases/', 'CHANGELOG.html']],
];
const generate = () => {
  mkdirSync(generated, { recursive: true });
  cpSync(resolve(root, 'site/public'), resolve(generated, 'public'), { recursive: true });
  for (const name of ['app.js', 'stories.js', 'brand.css', 'style.css'])
    cpSync(resolve(root, 'site', name), resolve(generated, name));
  writeFileSync(
    resolve(generated, 'index.html'),
    layout({ title: 'Scroll. Sync. Story.', home: true, body: home }),
  );
  for (const page of pages) {
    const prefix = '../'.repeat(page.url.split('/').length - 1) || './';
    const headings = [];
    const seen = new Map();
    const markdown = new Marked({
      renderer: {
        heading(token) {
          const raw = token.text.replaceAll('`', '');
          const id = slug(raw);
          const count = seen.get(id) ?? 0;
          seen.set(id, count + 1);
          const unique = count ? `${id}-${count}` : id;
          if (token.depth === 2) headings.push({ id: unique, text: raw });
          return `<h${token.depth} id="${unique}"><a class="heading-anchor" href="#${unique}">${this.parser.parseInline(token.tokens)}</a></h${token.depth}>`;
        },
      },
      walkTokens(token) {
        if (
          (token.type !== 'link' && token.type !== 'image') ||
          !token.href ||
          /^(?:[a-z]+:|#|\/\/)/iu.test(token.href)
        )
          return;
        const [path, fragment] = token.href.split('#');
        const target = resolve(dirname(page.file), path);
        const local = pages.find((candidate) => candidate.file === target);
        token.href = local
          ? `${prefix}${local.url}${fragment ? `#${fragment}` : ''}`
          : `https://github.com/mariozenmedina/frame-by-frame/blob/${revision}/${posix(relative(root, target))}${fragment ? `#${fragment}` : ''}`;
      },
    });
    const content = markdown.parse(page.markdown);
    const sidebar = groups
      .map(
        ([title, paths]) =>
          `<h3>${escapeHtml(title)}</h3>${pages
            .filter((item) =>
              paths.some((path) =>
                path.endsWith('/') ? item.url.startsWith(path) : item.url === path,
              ),
            )
            .map(
              (item) =>
                `<a href="${prefix}${item.url}"${item === page ? ' aria-current="page"' : ''}>${escapeHtml(item.title.replace(/^ADR \d+: /u, ''))}</a>`,
            )
            .join('')}`,
      )
      .join('');
    const body = `<div class="doc-meta"><span>DEVELOPMENT DOCS · ${revision}</span><a href="https://github.com/mariozenmedina/frame-by-frame/blob/${revision}/${posix(relative(root, page.file))}">View source ↗</a></div>${content}`;
    const target = resolve(generated, page.url);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(
      target,
      layout({
        title: page.title,
        body,
        root: prefix,
        sidebar,
        toc: headings.map(({ id, text }) => `<a href="#${id}">${escapeHtml(text)}</a>`).join(''),
      }),
    );
  }
  writeFileSync(
    resolve(generated, 'public/search-index.json'),
    JSON.stringify(
      pages.map(({ title, markdown, url }) => ({
        title,
        url,
        text: markdown
          .replace(/```[\s\S]*?```/gu, ' ')
          .replace(/[#*`[\]]/gu, '')
          .replace(/\s+/gu, ' ')
          .trim(),
      })),
    ),
  );
};
const config = {
  configFile: false,
  root: generated,
  base: './',
  resolve: {
    alias: ['canvas', 'video', 'types', 'index'].map((entry) => ({
      find: entry === 'index' ? '@frame-by-frame/core' : `@frame-by-frame/core/${entry}`,
      replacement: resolve(root, 'dist', `${entry}.js`),
    })),
  },
  optimizeDeps: { exclude: ['@frame-by-frame/core'] },
  server: {
    host: '0.0.0.0',
    port: 5174,
    open: false,
    fs: { allow: [generated, resolve(root, 'dist'), resolve(root, 'node_modules')] },
  },
  preview: { host: '0.0.0.0', port: 4174, open: false },
  build: {
    outDir: output,
    emptyOutDir: true,
    rollupOptions: {
      input: [
        resolve(generated, 'index.html'),
        ...pages.map((page) => resolve(generated, page.url)),
      ],
    },
  },
};
const mode = process.argv[2] ?? 'dev';
if (mode !== 'preview') generate();
if (mode === 'build') {
  await build(config);
  const files = walk(output).filter(
    (file) => !file.endsWith('sw.js') && !file.endsWith('offline-manifest.json'),
  );
  const bytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
  if (bytes > 32 * 1024 * 1024) throw new Error('Site exceeds the 32 MiB offline budget.');
  const hash = createHash('sha256');
  hash.update(readFileSync(resolve(output, 'sw.js')));
  for (const file of files.sort()) hash.update(readFileSync(file));
  const version = hash.digest('hex').slice(0, 16);
  const worker = resolve(output, 'sw.js');
  writeFileSync(worker, readFileSync(worker, 'utf8').replace('__SITE_VERSION__', version));
  writeFileSync(
    resolve(output, 'offline-manifest.json'),
    JSON.stringify({ version, bytes, files: files.map((file) => posix(relative(output, file))) }),
  );
  writeFileSync(resolve(output, '.nojekyll'), '');
  process.stdout.write(
    `Static documentation: ${pages.length} pages, ${(bytes / 1024 / 1024).toFixed(2)} MiB including all demo media.\n`,
  );
} else {
  if (mode === 'preview' && !existsSync(resolve(output, 'index.html')))
    throw new Error('Run pnpm build:site first.');
  const server = mode === 'preview' ? await preview(config) : await createServer(config);
  if (mode !== 'preview') await server.listen();
  server.printUrls();
  const shutdown = async () => {
    if (mode === 'preview') server.httpServer.close();
    else await server.close();
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
