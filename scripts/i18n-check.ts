import * as fs from 'node:fs';
import * as path from 'node:path';
import YAML from 'yaml';

const ROOT = path.resolve(__dirname, '..');
const LOCALES = ['en', 'de', 'ca'] as const;

type JsonRecord = Record<string, unknown>;

const UNIVERSAL_ERROR_CODES = [
  'auth.unauthenticated',
  'auth.forbidden',
  'auth.mfa_setup_required',
  'request.malformed',
  'internal',
  'not_found',
];

function flattenKeys(obj: JsonRecord, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      out.set(fullKey, value);
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of flattenKeys(value as JsonRecord, fullKey)) {
        out.set(k, v);
      }
    }
  }
  return out;
}

function readJson(filePath: string): Map<string, string> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing translation file: ${path.relative(ROOT, filePath)}`);
  }
  const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Expected JSON object in ${path.relative(ROOT, filePath)}`);
  }
  return flattenKeys(parsed as JsonRecord);
}

function checkParity(
  label: string,
  byLocale: ReadonlyMap<string, Map<string, string>>,
): string[] {
  const errors: string[] = [];
  const en = byLocale.get('en');
  if (!en) {
    return [`[${label}] missing en reference locale`];
  }

  for (const [key, val] of en) {
    if (val.trim() === '') errors.push(`[${label}] en key "${key}" is empty`);
  }

  for (const [locale, map] of byLocale) {
    if (locale === 'en') continue;
    for (const key of en.keys()) {
      if (!map.has(key)) errors.push(`[${label}] ${locale} is missing key "${key}"`);
    }
    for (const [key, val] of map) {
      if (val.trim() === '') errors.push(`[${label}] ${locale} key "${key}" is empty`);
      if (!en.has(key)) errors.push(`[${label}] ${locale} has extra key "${key}" not in en`);
    }
  }

  return errors;
}

function extractContractErrorCodes(openapiPath: string): Set<string> {
  const raw = fs.readFileSync(openapiPath, 'utf8');
  const doc = YAML.parse(raw) as { paths?: Record<string, Record<string, Record<string, unknown>>> };
  const codes = new Set<string>(UNIVERSAL_ERROR_CODES);

  if (doc?.paths) {
    for (const pathItem of Object.values(doc.paths)) {
      if (!pathItem || typeof pathItem !== 'object') continue;
      for (const op of Object.values(pathItem)) {
        if (!op || typeof op !== 'object') continue;
        const list = op['x-torq-error-codes'];
        if (Array.isArray(list)) {
          for (const code of list) {
            if (typeof code === 'string' && code.length > 0) {
              codes.add(code);
            }
          }
        }
      }
    }
  }

  return codes;
}

function main(): void {
  const problems: string[] = [];

  const appByLocale = new Map<string, Map<string, string>>();
  const errByLocale = new Map<string, Map<string, string>>();
  for (const locale of LOCALES) {
    appByLocale.set(
      locale,
      readJson(path.join(ROOT, 'src', 'i18n', 'locales', locale, 'app.json')),
    );
    errByLocale.set(
      locale,
      readJson(path.join(ROOT, 'src', 'i18n', 'synced', locale, 'errors.json')),
    );
  }

  problems.push(...checkParity('app', appByLocale));
  problems.push(...checkParity('errors', errByLocale));

  const openapiPath = path.join(ROOT, 'openapi', 'openapi.yaml');
  if (!fs.existsSync(openapiPath)) {
    problems.push('Missing openapi/openapi.yaml');
  } else {
    const codes = extractContractErrorCodes(openapiPath);
    for (const code of codes) {
      for (const locale of LOCALES) {
        if (!errByLocale.get(locale)?.has(code)) {
          problems.push(`[errors] ${locale} is missing contract error code "${code}"`);
        }
      }
    }
  }

  if (problems.length > 0) {
    console.error(`i18n:check failed with ${problems.length} issue(s):`);
    for (const p of problems) {
      console.error(`  - ${p}`);
    }
    process.exit(1);
  }

  const appCount = appByLocale.get('en')?.size ?? 0;
  const errCount = errByLocale.get('en')?.size ?? 0;
  console.log(
    `i18n:check passed (${LOCALES.join(', ')}: ${appCount} app keys, ${errCount} error keys, all contract codes covered).`,
  );
}

main();
