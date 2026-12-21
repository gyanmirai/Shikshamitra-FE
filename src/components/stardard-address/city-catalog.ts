import type { ICity } from 'country-state-city';

import { City } from 'country-state-city';

const gujaratAliases: Readonly<Record<string, string>> = {
  bagasra: 'Bagasara',
  delwada: 'Delvada',
  dohad: 'Dahod',
  jalalpur: 'Jalalpore',
  'jetpur (navagadh)': 'Jetpur',
  jodia: 'Jodiya',
  'jodiya bandar': 'Jodiya',
  jodhpur: 'Jamjodhpur',
  kawant: 'Kavant',
  kundla: 'Savarkundla',
  mahesana: 'Mehsana',
  'mangrol (junagadh)': 'Mangrol',
  morwa: 'Morva (Hadaf)',
  'paliyad (bhavnagar)': 'Paliyad',
  than: 'Thangadh',
  vasa: 'Vaso',
  vinchia: 'Vinchhiya',
  wadhai: 'Waghai',
};

// Gujarat Revenue Department district maps identify these as districts, rather than towns.
const gujaratDistricts = new Set([
  'banas kantha',
  'banaskantha',
  'dang',
  'dangs',
  'dangs (india)',
  'devbhumi dwarka',
  'devbhoomi dwarka',
  'gir somnath',
  'kachchh',
  'kutch',
  'kutch district',
  'narmada',
  'panch mahals',
  'panchmahal',
  'panchmahal district',
  'sabar kantha',
  'sabarkantha',
  'tapi',
  'the dangs',
]);

// The upstream Jodhpur (Ahmedabad) coordinates point at Jamjodhpur. Ahmedabad's
// Jodhpur is a municipal ward, so the ambiguous entry is omitted from new selections.
const gujaratInvalidEntries = new Set(['jodhpur (ahmedabad)']);

const gujaratChoiceLabels: Readonly<Record<string, string>> = {
  mahuva: 'Mahuva (Bhavnagar)',
  mandvi: 'Mandvi (Kutch)',
  // Census 2011 lists Vaghodia (INA) and Vaghodia (CT) as separate towns.
  'vaghodia ina': 'Vaghodia (Industrial Notified Area)',
};

const isGujarat = (countryCode: string, stateCode: string) =>
  countryCode === 'IN' && stateCode === 'GJ';

const cleanCityName = (name: string) =>
  name
    .trim()
    .replace(/[,.]+$/, '')
    .trimEnd();

export function canonicalCityName(name: string, countryCode: string, stateCode: string) {
  const cleaned = cleanCityName(name);
  const key = cleaned.toLowerCase();
  return isGujarat(countryCode, stateCode) && Object.hasOwn(gujaratAliases, key)
    ? gujaratAliases[key]
    : cleaned;
}

export function cityOptionLabel(name: string, countryCode: string, stateCode: string) {
  const key = name.toLowerCase();
  return isGujarat(countryCode, stateCode) && Object.hasOwn(gujaratChoiceLabels, key)
    ? gujaratChoiceLabels[key]
    : name;
}

export function cityOptionSearchText(name: string, countryCode: string, stateCode: string) {
  const label = cityOptionLabel(name, countryCode, stateCode);
  if (!isGujarat(countryCode, stateCode)) return label;

  const aliases = Object.entries(gujaratAliases)
    .filter(([, canonical]) => canonical.toLowerCase() === name.toLowerCase())
    .map(([alias]) => alias);

  return [label, ...aliases].join(' ');
}

export function normalizeCityOptions(
  source: readonly ICity[],
  countryCode: string,
  stateCode: string
) {
  const cities = new Map<string, ICity>();
  source.forEach((city) => {
    const sourceKey = cleanCityName(city.name).toLowerCase();
    if (
      isGujarat(countryCode, stateCode) &&
      (gujaratDistricts.has(sourceKey) || gujaratInvalidEntries.has(sourceKey))
    ) {
      return;
    }

    const name = canonicalCityName(city.name, countryCode, stateCode);
    const key = name.toLowerCase();
    if (key && (!cities.has(key) || city.name === name)) {
      cities.set(key, { ...city, name });
    }
  });

  return Array.from(cities.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function getCityOptions(countryCode: string, stateCode: string) {
  return normalizeCityOptions(
    City.getCitiesOfState(countryCode, stateCode),
    countryCode,
    stateCode
  );
}
