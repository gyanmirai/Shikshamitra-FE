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
const academics = process.argv.includes('--academics');
const scope = academics
  ? /^src\/(?:app\/\(auth-route\)\/(?:academic|calendar|examination|assessment)\/|screens\/(?:academic|assessment|calendar|examination)\/|redux\/(?:academicAPI|academics|academic-setup|academic-notifications|academicOrganizationOptions|board|class|classManagementApi|division|eventHoliday|medium|subject|year|calendar)\/|(?:utils|constants)\/academic-|hooks\/use-academic-)/
  : /^src\/(?:app\/\(auth-route\)\/hr\/|screens\/hr\/|redux\/(?:hr|runPayroll)\/|(?:utils|constants)\/hr-|hooks\/use-hr-)/;
const blocks = new Map();
const unused = new Set([6133, 6192, 6196, 6198]);
let count = 0;
let largeFiles = 0;
let explicitAny = 0;
let duplicates = 0;
let unusedCount = 0;
let typeErrors = 0;
function inspectType(node) {
  if (node.kind === ts.SyntaxKind.AnyKeyword) explicitAny++;
  ts.forEachChild(node, inspectType);
}
for (const source of program.getSourceFiles()) {
  const file = path.relative(process.cwd(), source.fileName).replaceAll('\\', '/');
  if (!scope.test(file) || /__tests__|fixture|\.(test|spec)\./i.test(file)) continue;
  count++;
  inspectType(source);
  if (source.getLineStarts().length - Number(source.text.endsWith('\n')) > 1000) largeFiles++;
  const diagnostics = program
    .getSemanticDiagnostics(source)
    .filter((d) => academics || unused.has(d.code));
  if (diagnostics.length) {
    const unusedHere = diagnostics.filter((d) => unused.has(d.code)).length;
    unusedCount += unusedHere;
    typeErrors += diagnostics.length - unusedHere;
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
      duplicates++;
      console.error('Duplicate block ending at', blocks.get(key), 'and', end);
      process.exitCode = 1;
      break;
    }
    blocks.set(key, end);
    window.shift();
  }
}
const name = academics ? 'Academics' : 'HR';
if (!count) throw new Error('No ' + name + ' sources found');
console.log(name + ' sources checked:', count);
console.log({ largeFiles, explicitAny, duplicates, unusedCount, typeErrors });
