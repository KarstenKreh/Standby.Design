import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLINT_PACKAGES, installCommand, usesVue } from '../src/init.js';

const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'standby-design-lint.js');
const { version } = JSON.parse(readFileSync(path.join(path.dirname(BIN), '..', 'package.json'), 'utf8'));
const OWN = `standby-design-lint@${version}`;
const PRE_COMMIT_LINE = '[ ! -e node_modules/.bin/standby-design-lint ] || npx --no-install standby-design-lint --staged --warn || true';

function runInit(cwd) {
  return spawnSync(process.execPath, [BIN, 'init', '--no-install'], { cwd, encoding: 'utf8' });
}

function runCli(cwd, ...args) {
  return spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
}

function manifest(project) {
  return JSON.parse(read(project, 'package.json'));
}

function read(project, file) {
  return readFileSync(path.join(project, file), 'utf8');
}

describe('init', () => {
  let project;

  beforeEach(() => {
    project = mkdtempSync(path.join(tmpdir(), 'standby-init-'));
    execFileSync('git', ['init', '-q'], { cwd: project });
    writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'app', devDependencies: { 'standby-design-lint': '^0.2.0' } }, null, 2));
    mkdirSync(path.join(project, '.github'));
  });

  afterEach(() => rmSync(project, { recursive: true, force: true }));

  it('sets up hook, skill, pre-commit, CI, settings and agent instructions', () => {
    const result = runInit(project);
    assert.equal(result.status, 0, result.stderr);

    const settings = JSON.parse(read(project, '.claude/settings.json'));
    assert.equal(settings.hooks.PostToolUse.length, 1);
    assert.match(settings.hooks.PostToolUse[0].hooks[0].command, /standby-design-lint --hook/);

    assert.match(read(project, '.claude/skills/design-review/SKILL.md'), /name: design-review/);
    assert.match(read(project, '.git/hooks/pre-commit'), /standby-design-lint --staged --warn/);
    assert.match(read(project, '.github/workflows/design-lint.yml'), /npm ci\n.*npx --no-install standby-design-lint --since origin\//s);
    assert.deepEqual(manifest(project).standbyDesignLint.componentPaths, ['/components/ui/']);
    assert.equal(manifest(project).scripts.prepare, 'standby-design-lint hooks || exit 0');
    assert.match(read(project, 'AGENTS.md'), /get_design_rules/);
    assert.equal(read(project, 'CLAUDE.md'), '@AGENTS.md\n');
    assert.match(read(project, '.gitignore'), /^\.design-review\/$/m);
  });

  it('changes nothing on a second run', () => {
    runInit(project);
    const second = runInit(project);
    assert.equal(second.status, 0, second.stderr);
    const statuses = second.stdout.split('\n').filter((line) => line.startsWith('  '));
    assert.ok(statuses.every((line) => line.endsWith('unverändert')), second.stdout);
  });

  it('keeps foreign hooks and project text, and replaces its own entries', () => {
    mkdirSync(path.join(project, '.claude'));
    writeFileSync(path.join(project, '.claude', 'settings.json'), JSON.stringify({
      permissions: { allow: ['Bash(ls)'] },
      hooks: { PostToolUse: [
        { matcher: 'Write', hooks: [{ type: 'command', command: 'prettier --write' }] },
        { matcher: 'Edit', hooks: [{ type: 'command', command: 'node old/standby-design-lint.js --hook' }] },
      ] },
    }));
    writeFileSync(path.join(project, 'CLAUDE.md'), '# App\n\nEigene Notizen.\n');
    writeFileSync(path.join(project, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nnpm test\nnpx standby-design-lint --staged\n');

    assert.equal(runInit(project).status, 0);

    const settings = JSON.parse(read(project, '.claude/settings.json'));
    assert.deepEqual(settings.permissions, { allow: ['Bash(ls)'] });
    const commands = settings.hooks.PostToolUse.flatMap((entry) => entry.hooks.map((hook) => hook.command));
    assert.deepEqual(commands, ['prettier --write', 'npx --no-install standby-design-lint --hook']);

    const claude = read(project, 'CLAUDE.md');
    assert.match(claude, /^# App\n\nEigene Notizen\.\n\n<!-- standby-design-lint:start -->/);
    assert.match(read(project, 'AGENTS.md'), /<!-- standby-design-lint:start -->/);

    const hook = read(project, '.git/hooks/pre-commit');
    assert.equal(hook, `#!/bin/sh\nnpm test\n${PRE_COMMIT_LINE}\n`);
  });

  it('writes into husky when the project uses it, without a prepare script of its own', () => {
    mkdirSync(path.join(project, '.husky'));
    writeFileSync(path.join(project, '.husky', 'pre-commit'), 'npx lint-staged\n');
    runInit(project);
    assert.equal(read(project, '.husky/pre-commit'), `npx lint-staged\n${PRE_COMMIT_LINE}\n`);
    assert.equal(manifest(project).scripts, undefined);
  });

  it('puts its pre-commit line before a closing exit, so the line runs', () => {
    mkdirSync(path.join(project, '.husky'));
    writeFileSync(path.join(project, '.husky', 'pre-commit'), '#!/bin/sh\nset -e\nFORMAT_EXIT_CODE=0\npnpm dlx ultracite fix || FORMAT_EXIT_CODE=$?\n\nexit $FORMAT_EXIT_CODE\n');
    runInit(project);
    runInit(project);
    assert.equal(read(project, '.husky/pre-commit'), `#!/bin/sh\nset -e\nFORMAT_EXIT_CODE=0\npnpm dlx ultracite fix || FORMAT_EXIT_CODE=$?\n\n${PRE_COMMIT_LINE}\nexit $FORMAT_EXIT_CODE\n`);
  });

  it('installs into the workspace root of a pnpm monorepo with a fixed version', () => {
    writeFileSync(path.join(project, 'pnpm-lock.yaml'), '');
    writeFileSync(path.join(project, 'pnpm-workspace.yaml'), 'packages:\n  - apps/*\n');
    const [command, args] = installCommand(project);
    assert.equal(command, 'pnpm');
    assert.deepEqual(args, ['add', '-D', '-w', '-E', OWN, ...ESLINT_PACKAGES]);
  });

  it('adds only the ESLint packages the project does not have yet', () => {
    writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'app', devDependencies: { eslint: '^9.28.0', typescript: '7.0.2' } }));
    const [command, args] = installCommand(project);
    assert.equal(command, 'npm');
    assert.deepEqual(args, ['install', '-D', '-E', OWN, '@typescript-eslint/parser']);
  });

  it('runs the CI check from the lockfile, not through npx --yes', () => {
    writeFileSync(path.join(project, 'pnpm-lock.yaml'), '');
    runInit(project);
    const workflow = read(project, '.github/workflows/design-lint.yml');
    assert.match(workflow, /pnpm install --frozen-lockfile/);
    assert.match(workflow, /pnpm exec standby-design-lint --since origin\//);
    assert.doesNotMatch(workflow, /--yes|@latest/);
  });

  it('keeps an existing prepare script and runs its own step after it', () => {
    writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'app', scripts: { prepare: 'npm run build' } }));
    runInit(project);
    runInit(project);
    assert.equal(manifest(project).scripts.prepare, 'npm run build && (standby-design-lint hooks || exit 0)');
  });

  function commit(project) {
    const git = (...args) => spawnSync('git', ['-c', 'user.email=test@example.com', '-c', 'user.name=test', ...args], { cwd: project, encoding: 'utf8' });
    git('add', 'package.json');
    return git('commit', '-m', 'on a branch without the package');
  }

  it('never blocks a commit while the package is missing', () => {
    runInit(project);
    const result = commit(project);
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stderr, /npm error/);
  });

  it('never blocks a commit under set -e either', () => {
    writeFileSync(path.join(project, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nset -e\n');
    runInit(project);
    const result = commit(project);
    assert.equal(result.status, 0, result.stderr);
  });

  it('never blocks a commit when the installed lint itself fails', () => {
    runInit(project);
    const bin = path.join(project, 'node_modules', '.bin');
    mkdirSync(bin, { recursive: true });
    writeFileSync(path.join(bin, 'standby-design-lint'), '#!/bin/sh\nexit 2\n', { mode: 0o755 });
    const result = commit(project);
    assert.equal(result.status, 0, result.stderr);
  });

  it('replaces the old blocking pre-commit line on a new run', () => {
    writeFileSync(path.join(project, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nnpx --no-install standby-design-lint --staged --warn\n');
    runInit(project);
    const hook = read(project, '.git/hooks/pre-commit');
    assert.equal(hook.match(/standby-design-lint --staged/g).length, 1);
    assert.match(hook, /\|\| true\n$/);
  });

  it('installs the Vue parser when the project uses Vue, even if another package brought it along', () => {
    writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'app', dependencies: { vue: '^3.5.0' }, devDependencies: { eslint: '^9.17.0', '@typescript-eslint/parser': '^8.0.0', typescript: '~5.9' } }));
    mkdirSync(path.join(project, 'node_modules', 'vue-eslint-parser'), { recursive: true });
    writeFileSync(path.join(project, 'node_modules', 'vue-eslint-parser', 'package.json'), '{}');
    assert.deepEqual(installCommand(project), ['npm', ['install', '-D', '-E', OWN, 'vue-eslint-parser']]);
  });

  it('recognizes Vue by tracked .vue files when the root package does not declare it', () => {
    writeFileSync(path.join(project, 'App.vue'), '<template><div /></template>\n');
    assert.equal(usesVue(project), false);
    execFileSync('git', ['add', 'App.vue'], { cwd: project });
    assert.equal(usesVue(project), true);
  });

  it('leaves the Vue parser out of projects without Vue', () => {
    assert.equal(installCommand(project)[1].includes('vue-eslint-parser'), false);
  });

  it('sets up the pre-commit in a fresh clone through the hooks command', () => {
    const result = runCli(project, 'hooks');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Pre-Commit \.git\/hooks\/pre-commit angelegt/);
    assert.match(read(project, '.git/hooks/pre-commit'), /standby-design-lint --staged --warn/);
    assert.equal(runCli(project, 'hooks').stdout, '');
  });

  it('lets npm install pass when the package or the repository is missing', () => {
    runInit(project);
    const prepare = manifest(project).scripts.prepare;
    const withoutPackage = spawnSync(prepare, { cwd: project, shell: true, encoding: 'utf8' });
    assert.equal(withoutPackage.status, 0, withoutPackage.stderr);
    rmSync(path.join(project, '.git'), { recursive: true, force: true });
    assert.equal(runCli(project, 'hooks').status, 0);
    const failingBuild = spawnSync(`node -e "process.exit(3)" && (${prepare})`, { cwd: project, shell: true });
    assert.notEqual(failingBuild.status, 0);
  });

  it('refuses to run outside a project', () => {
    rmSync(path.join(project, 'package.json'));
    const result = runInit(project);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Kein package\.json/);
  });
});

describe('init and an adjusted workflow', () => {
  let project;
  const file = () => path.join(project, '.github/workflows/design-lint.yml');

  beforeEach(() => {
    project = mkdtempSync(path.join(tmpdir(), 'standby-workflow-'));
    execFileSync('git', ['init', '-q'], { cwd: project });
    writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'app' }, null, 2));
    mkdirSync(path.join(project, '.github'));
  });

  afterEach(() => rmSync(project, { recursive: true, force: true }));

  it('keeps a workflow the project has changed and says so', () => {
    runInit(project);
    const adjusted = read(project, '.github/workflows/design-lint.yml').replace('actions/checkout@v4', 'actions/checkout@0123456789abcdef0123456789abcdef01234567');
    writeFileSync(file(), adjusted);
    const result = runInit(project);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(read(project, '.github/workflows/design-lint.yml'), adjusted);
    assert.match(result.stdout, /design-lint\.yml.*: von Hand angepasst, bleibt stehen/);
  });

  it('updates a workflow it wrote itself, also one from before the checksum', () => {
    runInit(project);
    const generated = read(project, '.github/workflows/design-lint.yml');
    const body = generated.slice(generated.indexOf('\n') + 1);
    const older = body.replace('node-version: 22', 'node-version: 20');
    const sum = createHash('sha256').update(older).digest('hex').slice(0, 12);
    writeFileSync(file(), `# Erzeugt von standby-design-lint init, Prüfsumme ${sum}. Nach einer Änderung lässt init die Datei stehen.\n${older}`);
    assert.match(runInit(project).stdout, /design-lint\.yml.*: aktualisiert/);
    assert.equal(read(project, '.github/workflows/design-lint.yml'), generated);
    writeFileSync(file(), body);
    assert.match(runInit(project).stdout, /design-lint\.yml.*: aktualisiert/);
    assert.equal(read(project, '.github/workflows/design-lint.yml'), generated);
  });

  it('names the workflow permission when it writes the file', () => {
    assert.match(runInit(project).stdout, /Recht `workflow`/);
    assert.doesNotMatch(runInit(project).stdout, /Recht `workflow`/);
  });
});

describe('--warn', () => {
  it('reports violations but exits with 0', () => {
    const project = mkdtempSync(path.join(tmpdir(), 'standby-warn-'));
    try {
      mkdirSync(path.join(project, 'src'));
      writeFileSync(path.join(project, 'package.json'), JSON.stringify({ name: 'app', standbyDesignLint: {} }));
      writeFileSync(path.join(project, 'src', 'view.tsx'), 'export const V = () => <div className="bg-[#fff]" />;\n');
      const strict = spawnSync(process.execPath, [BIN, 'src'], { cwd: project, encoding: 'utf8' });
      const warn = spawnSync(process.execPath, [BIN, 'src', '--warn'], { cwd: project, encoding: 'utf8' });
      assert.equal(strict.status, 1);
      assert.equal(warn.status, 0);
      assert.match(warn.stdout, /bg-\[#fff\]/);
      assert.match(warn.stdout, /Der Commit läuft trotzdem/);
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  });
});
