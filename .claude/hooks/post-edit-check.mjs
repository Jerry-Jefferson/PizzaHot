#!/usr/bin/env node
// .claude/hooks/post-edit-check.mjs
//
// PostToolUse hook for Write/Edit/MultiEdit. Runs lint for the app the edited file
// belongs to (backend/ or frontend/) and only the tests that depend on that file
// (jest --findRelatedTests / vitest related); other paths are skipped.
// On failure it exits 2 and writes the output tail to stderr so Claude sees it.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const OUTPUT_TAIL_LINES = 40;

const SOURCE_FILE = /\.(ts|mts|js|mjs|vue)$/;

const TEST_RUNNER = { backend: "jest", frontend: "vitest" };

const CHECKS = {
  backend: [
    { name: "lint", command: () => "npm run lint" },
    {
      name: "related tests",
      command: (file) => `npm test -- --findRelatedTests "${file}" --passWithNoTests`,
      sourceOnly: true,
    },
  ],
  frontend: [
    { name: "lint", command: () => "npm run lint:fix" },
    {
      name: "related tests",
      command: (file) => `npx vitest related "${file}" --run --passWithNoTests`,
      sourceOnly: true,
    },
  ],
};

async function readStdin() {
  let input = "";
  for await (const chunk of process.stdin) {
    input += chunk;
  }
  return input;
}

function detectApp(projectDir, filePath) {
  if (!filePath) {
    return undefined;
  }

  const absolute = path.resolve(projectDir, filePath);
  const [topLevel] = path.relative(projectDir, absolute).split(path.sep);

  return Object.hasOwn(CHECKS, topLevel) ? topLevel : undefined;
}

function tail(text, lines) {
  return text.trimEnd().split(/\r?\n/).slice(-lines).join("\n");
}

async function main() {
  let payload;
  try {
    payload = JSON.parse(await readStdin());
  } catch {
    process.exit(0);
  }

  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? payload?.cwd ?? process.cwd();
  const filePath = payload?.tool_input?.file_path;
  const app = detectApp(projectDir, filePath);
  const appDir = app && path.join(projectDir, app);

  if (!app || !existsSync(path.join(appDir, "node_modules", TEST_RUNNER[app]))) {
    process.exit(0);
  }

  const absoluteFile = path.resolve(projectDir, filePath);
  const isSource = SOURCE_FILE.test(absoluteFile) && existsSync(absoluteFile);

  for (const check of CHECKS[app]) {
    if (check.sourceOnly && !isSource) {
      continue;
    }

    const command = check.command(absoluteFile);
    const result = spawnSync(command, {
      cwd: appDir,
      shell: true,
      encoding: "utf8",
      env: { ...process.env, FORCE_COLOR: "0" },
    });

    if (result.status !== 0) {
      const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
      process.stderr.write(
        `[post-edit-check] ${app} ${check.name} failed (${command}):\n` +
          `${tail(output, OUTPUT_TAIL_LINES)}\n`
      );
      process.exit(2);
    }
  }

  process.exit(0);
}

main();
