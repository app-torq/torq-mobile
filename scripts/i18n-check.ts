import * as fs from 'node:fs';
import * as path from 'node:path';
import YAML from 'yaml';

const ROOT = path.resolve(__dirname, '..');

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

function checkParity(label: string, en: Map<string, string>, de: Map<string, string>): string[] {
  const errors: string[] = [];

  for (const [key, val] of en) {
    if (val.trim() === '') errors.push(`[${label}] en key "${key}" is empty`);
    if (!de.has(key)) errors.push(`[${label}] de is missing key "${key}"`);
  }
  for (const [key, val] of de) {
    if (val.trim() === '') errors.push(`[${label}] de key "${key}" is empty`);
    if (!en.has(key)) errors.push(`[${label}] de has extra key "${key}" not in en`);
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

  const appEn = readJson(path.join(ROOT, 'src', 'i18n', 'locales', 'en', 'app.json'));
  const appDe = readJson(path.join(ROOT, 'src', 'i18n', 'locales', 'de', 'app.json'));
  problems.push(...checkParity('app', appEn, appDe));

  const errEn = readJson(path.join(ROOT, 'src', 'i18n', 'synced', 'en', 'errors.json'));
  const errDe = readJson(path.join(ROOT, 'src', 'i18n', 'synced', 'de', 'errors.json'));
  problems.push(...checkParity('errors', errEn, errDe));

  const openapiPath = path.join(ROOT, 'openapi', 'openapi.yaml');
  if (!fs.existsSync(openapiPath)) {
    problems.push('Missing openapi/openapi.yaml');
  } else {
    const codes = extractContractErrorCodes(openapiPath);
    for (const code of codes) {
      if (!errEn.has(code)) {
        problems.push(`[errors] en is missing contract error code "${code}"`);
      }
      if (!errDe.has(code)) {
        problems.push(`[errors] de is missing contract error code "${code}"`);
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

  console.log(`i18n:check passed (${appEn.size} app keys, ${errEn.size} error keys, all contract codes covered).`);
}

main();
