import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const OPENAPI_PATH = path.join(ROOT, 'openapi', 'openapi.yaml');
const SCHEMA_PATH = path.join(ROOT, 'src', 'api', 'schema.d.ts');
const VERSION_PATH = path.join(ROOT, 'openapi', 'VERSION');

function main(): void {
  if (!fs.existsSync(OPENAPI_PATH)) {
    console.error('Missing openapi/openapi.yaml. Run npm run api:sync -- v1.25.0');
    process.exit(1);
  }
  if (!fs.existsSync(SCHEMA_PATH)) {
    console.error('Missing src/api/schema.d.ts. Run npm run api:sync -- v1.25.0');
    process.exit(1);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'torq-api-check-'));
  const tmpSchema = path.join(tmpDir, 'schema.d.ts');

  try {
    const openapiTsBin = path.join(ROOT, 'node_modules', '.bin', 'openapi-typescript');
    execFileSync(openapiTsBin, [OPENAPI_PATH, '-o', tmpSchema], { stdio: 'pipe' });

    const expected = fs.readFileSync(tmpSchema, 'utf8');
    const actual = fs.readFileSync(SCHEMA_PATH, 'utf8');

    if (actual !== expected) {
      const version = fs.existsSync(VERSION_PATH) ? fs.readFileSync(VERSION_PATH, 'utf8').trim() : 'v1.25.0';
      console.error(`src/api/schema.d.ts is out of date with openapi/openapi.yaml.`);
      console.error(`Run: npm run api:sync -- ${version}`);
      process.exit(1);
    }

    console.log('api:check passed (src/api/schema.d.ts matches openapi/openapi.yaml).');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
