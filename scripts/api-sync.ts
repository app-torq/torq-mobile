import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const SERVER_REPO = path.resolve(ROOT, '..', 'torq');
const TAG_RE = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SYNCED_LOCALES = ['en', 'de', 'ca'] as const;

async function readFromTag(tag: string, repoRelativePath: string): Promise<string> {
  if (fs.existsSync(path.join(SERVER_REPO, '.git'))) {
    try {
      return execFileSync('git', ['-C', SERVER_REPO, 'show', `${tag}:${repoRelativePath}`], {
        encoding: 'utf8',
        maxBuffer: 20 * 1024 * 1024,
      });
    } catch {
      // Fall through to GitHub fetch if the local repo doesn't have the tag yet.
    }
  }

  const url = `https://raw.githubusercontent.com/app-torq/torq/${tag}/${repoRelativePath}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  return await res.text();
}

function writeFileEnsureDir(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

async function main(): Promise<void> {
  const tag = process.argv[2];
  if (!tag || !TAG_RE.test(tag)) {
    console.error('Usage: npm run api:sync -- v1.25.0');
    process.exit(1);
  }

  console.log(`Syncing API contract and error translations from torq ${tag}...`);

  const [openapiYaml, errorEntries] = await Promise.all([
    readFromTag(tag, 'openapi.yaml'),
    Promise.all(
      SYNCED_LOCALES.map(async (locale) => {
        const content = await readFromTag(tag, `web/src/i18n/locales/${locale}/errors.json`);
        return [locale, content] as const;
      }),
    ),
  ]);

  writeFileEnsureDir(path.join(ROOT, 'openapi', 'openapi.yaml'), openapiYaml);
  writeFileEnsureDir(path.join(ROOT, 'openapi', 'VERSION'), `${tag}\n`);
  for (const [locale, content] of errorEntries) {
    writeFileEnsureDir(path.join(ROOT, 'src', 'i18n', 'synced', locale, 'errors.json'), content);
  }

  const openapiTsBin = path.join(ROOT, 'node_modules', '.bin', 'openapi-typescript');
  execFileSync(
    openapiTsBin,
    [path.join(ROOT, 'openapi', 'openapi.yaml'), '-o', path.join(ROOT, 'src', 'api', 'schema.d.ts')],
    { stdio: 'inherit' },
  );

  console.log(`Synced torq ${tag} and regenerated src/api/schema.d.ts.`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
