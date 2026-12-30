import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

import { readDashboardContract } from '../src/test/dashboard-contract.ts';

const file = new URL('../src/screens/mainDashboard/dashboard-contract.v1.json', import.meta.url);
const contract = readDashboardContract();
const json = JSON.stringify(contract, null, 2);

if (process.argv[2] === '--refresh') {
  fs.writeFileSync(file, json + '\n');
} else if (process.argv[2] === '--check') {
  // JSON omits optional fields with undefined values.
  if (!isDeepStrictEqual(JSON.parse(json), JSON.parse(fs.readFileSync(file, 'utf8')))) {
    throw new Error(
      'Dashboard contract drift. Review the backend change before running npm run dashboard:contract:refresh.'
    );
  }
} else {
  throw new Error('Use --check or --refresh');
}
console.log(
  `Dashboard contract v${contract.version}: ${contract.widgets.length} widgets, ${contract.requiredIds.length} reader references.`
);
