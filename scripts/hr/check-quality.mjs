import path from 'node:path';
import ts from 'typescript';

const config = ts.getParsedCommandLineOfConfigFile(
  'tsconfig.json',
  { noUnusedLocals: true },
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic(diagnostic) {
      throw new Error(String(diagnostic.messageText));
    },
  }
);
const program = ts.createProgram(config.fileNames, config.options);
const scope =
  /^src\/(?:app\/\(auth-route\)\/hr\/|screens\/hr\/|redux\/(?:hr|runPayroll)\/|(?:utils|constants)\/hr-|hooks\/use-hr-)/;
const blocks = new Map();
const unused = new Set([6133, 6192, 6196, 6198]);
let count = 0;
for (const source of program.getSourceFiles()) {
  const file = path.relative(process.cwd(), source.fileName).replaceAll('\\', '/');
  if (!scope.test(file) || /__tests__|fixture|\.(test|spec)\./i.test(file)) continue;
  count++;
  const diagnostics = program.getSemanticDiagnostics(source).filter((d) => unused.has(d.code));
  if (diagnostics.length) {
    console.error(
      ts.formatDiagnostics(diagnostics, {
        ...ts.sys,
        getNewLine: () => ts.sys.newLine,
        getCanonicalFileName: (f) => f,
      })
    );
    process.exitCode = 1;
  }
  const lines = source.text.split('\n').map((line) => line.trim());
  const window = [];
  for (const [index, line] of lines.entries()) {
    if (!/[a-z0-9]/i.test(line) || /^(import |\/\/|\*)/.test(line)) continue;
    window.push(line);
    if (window.length < 30) continue;
    const key = window.join('\n');
    const end = file + ':' + (index + 1);
    if (blocks.has(key)) {
      console.error('Duplicate block ending at', blocks.get(key), 'and', end);
      process.exitCode = 1;
      break;
    }
    blocks.set(key, end);
    window.shift();
  }
}
if (!count) throw new Error('No HR sources found');
console.log('HR sources checked:', count);
