import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const exampleRoot = resolve(projectRoot, '..', 'f2f-vue-example');

if (!existsSync(resolve(exampleRoot, 'package.json'))) {
  throw new Error(`The tutorial project is missing at ${exampleRoot}.`);
}

const requireExample = createRequire(resolve(exampleRoot, 'package.json'));
let vitePath;
try {
  vitePath = requireExample.resolve('vite');
} catch (cause) {
  throw new Error(`Install tutorial dependencies first: pnpm --dir "${exampleRoot}" install`, {
    cause,
  });
}

const { createServer } = await import(pathToFileURL(vitePath).href);
const server = await createServer({
  root: exampleRoot,
  resolve: {
    alias: ['canvas', 'video', 'types', 'index'].map((entry) => ({
      find: entry === 'index' ? '@frame-by-frame/core' : `@frame-by-frame/core/${entry}`,
      replacement: resolve(projectRoot, 'dist', `${entry}.js`),
    })),
  },
  optimizeDeps: { exclude: ['@frame-by-frame/core'] },
  server: {
    open: false,
    fs: { allow: [exampleRoot, projectRoot] },
  },
});

await server.listen();
process.stdout.write(`Tutorial using the current library build from ${projectRoot}\n`);
server.printUrls();

const shutdown = async () => {
  await server.close();
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
