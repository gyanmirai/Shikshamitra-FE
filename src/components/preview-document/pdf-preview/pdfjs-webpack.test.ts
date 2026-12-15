// @vitest-environment node
import os from 'node:os';
import vm from 'node:vm';
import path from 'node:path';
import { it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { rm, mkdtemp, readFile } from 'node:fs/promises';

it('initializes the PDF library and worker in Next development Webpack eval modules', async () => {
  const require = createRequire(import.meta.url);
  const { webpack } = require('next/dist/compiled/webpack/webpack');
  const output = await mkdtemp(path.join(os.tmpdir(), 'shikshamitra-pdf-webpack-'));
  if (
    path.dirname(output) !== path.resolve(os.tmpdir()) ||
    !path.basename(output).startsWith('shikshamitra-pdf-webpack-')
  )
    throw new Error('Unexpected PDF test output directory.');
  try {
    const compiler = webpack({
      mode: 'development',
      devtool: 'eval-source-map',
      target: 'node',
      entry: {
        library: path.resolve('src/components/preview-document/pdf-preview/pdfjs.ts'),
        worker: require.resolve('pdfjs-dist/build/pdf.worker.min.mjs'),
      },
      output: { path: output, filename: '[name].cjs', library: { type: 'commonjs2' } },
    });
    await new Promise<void>((resolve, reject) => {
      compiler.run((error: Error | null, stats: any) => {
        compiler.close(() => {
          if (error || stats?.hasErrors()) reject(error ?? new Error(stats.toString()));
          else resolve();
        });
      });
    });
    const entries = [
      ['library', 'getDocument'],
      ['worker', 'WorkerMessageHandler'],
    ] as const;
    const scripts = await Promise.all(entries.map(async ([name, exported]) => {
      const filename = path.join(output, `${name}.cjs`);
      return { filename, exported, script: await readFile(filename, 'utf8') };
    }));
    scripts.forEach(({ filename, exported, script }) => {
      const module = { exports: {} as Record<string, unknown> };
      vm.runInNewContext(script, {
        module,
        exports: module.exports,
        require,
        process,
        console,
        __dirname: output,
        __filename: filename,
        DOMMatrix: class {},
        TextDecoder,
        TextEncoder,
        URL,
      });
      expect(module.exports[exported]).toBeTypeOf('function');
    });
  } finally {
    await rm(output, { recursive: true, force: true });
  }
}, 120000);
