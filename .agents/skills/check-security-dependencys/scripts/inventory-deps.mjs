#!/usr/bin/env node
// Dependency inventory for the Bun workspaces monorepo.
// Dependency-free on purpose: runs with `bun` or `node` (>= 18), before any
// install/audit step, and never writes to package.json or bun.lock.
//
// Sources:
//   - workspace package.json files (root + `workspaces` globs, e.g. apps/*, packages/*)
//   - bun.lock (text lockfile, JSON with trailing commas) for resolved versions
//
// Usage:
//   bun .agents/skills/check-security-dependencys/scripts/inventory-deps.mjs \
//     --json  .security-deps/<run-id>/inventory.json \
//     --md    .security-deps/<run-id>/inventory.md \
//     [--audit .security-deps/<run-id>/audit.json]
//
// --audit cross-references the output of `bun audit --json` (object keyed by
// package name) with the lockfile: installed versions, lockfile paths and
// whether the vulnerable package is declared directly by some workspace.
//
// Exit codes: 0 = ok, 2 = invalid input.

import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const DEP_FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];
const SEVERITY_ORDER = ["critical", "high", "moderate", "low", "info"];

function parseArgs(argv) {
  const args = { json: null, md: null, audit: null, lock: "bun.lock" };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];

    switch (arg) {
      case "--json":
        args.json = next;
        i += 1;
        break;
      case "--md":
        args.md = next;
        i += 1;
        break;
      case "--audit":
        args.audit = next;
        i += 1;
        break;
      case "--lock":
        args.lock = next;
        i += 1;
        break;
      case "--help":
      case "-h":
        console.log(
          [
            "inventory-deps.mjs [--json <file>] [--md <file>] [--audit <bun-audit.json>] [--lock <bun.lock>]",
            "",
            "Lists every workspace (root + `workspaces` globs) with declared ranges and the",
            "versions resolved in bun.lock. With --audit, maps each vulnerable package from",
            "`bun audit --json` to installed versions, lockfile paths and direct declarations.",
          ].join("\n"),
        );
        process.exit(0);
        break;
      default:
        if (arg.startsWith("--")) {
          console.error(`Unknown option: ${arg}`);
          process.exit(2);
        }
    }
  }

  return args;
}

// bun.lock is JSON with trailing commas. Remove commas that precede } or ],
// ignoring anything inside strings.
function parseJsonc(text) {
  let out = "";
  let inString = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inString) {
      out += ch;
      if (ch === "\\") {
        out += text[i + 1] ?? "";
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }

    if (ch === ",") {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) {
        j += 1;
      }
      if (text[j] === "}" || text[j] === "]") {
        continue;
      }
    }

    out += ch;
  }

  return JSON.parse(out);
}

async function readJson(filePath, { jsonc = false } = {}) {
  let text;
  try {
    text = await readFile(filePath, "utf8");
  } catch {
    return null;
  }
  // Strip UTF-8/UTF-16 BOM if a shell wrote one.
  text = text.replace(/^﻿/, "");
  return jsonc ? parseJsonc(text) : JSON.parse(text);
}

function toPosix(p) {
  return p.split(path.sep).join("/");
}

// Supports the common `dir/*` and literal `dir` workspace patterns.
async function expandWorkspaceGlobs(root, patterns) {
  const dirs = [];

  for (const pattern of patterns) {
    if (pattern.endsWith("/*")) {
      const base = path.join(root, pattern.slice(0, -2));
      let entries = [];
      try {
        entries = await readdir(base, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (entry.isDirectory() && entry.name !== "node_modules") {
          dirs.push(path.join(base, entry.name));
        }
      }
    } else if (!pattern.includes("*")) {
      dirs.push(path.join(root, pattern));
    }
  }

  return dirs;
}

function splitNameVersion(spec) {
  const at = spec.lastIndexOf("@");
  if (at <= 0) {
    return { name: spec, version: null };
  }
  return { name: spec.slice(0, at), version: spec.slice(at + 1) };
}

// Index bun.lock `packages`: lockfile key -> { name, version }.
function indexLockPackages(lock) {
  const byKey = new Map();
  const byName = new Map();

  for (const [key, value] of Object.entries(lock?.packages ?? {})) {
    if (!Array.isArray(value) || typeof value[0] !== "string") {
      continue;
    }
    const { name, version } = splitNameVersion(value[0]);
    const entry = { key, name, version };
    byKey.set(key, entry);
    if (!byName.has(name)) {
      byName.set(name, []);
    }
    byName.get(name).push(entry);
  }

  return { byKey, byName };
}

function resolveVersion(index, workspaceName, dep) {
  const scoped = index.byKey.get(`${workspaceName}/${dep}`);
  if (scoped) {
    return scoped.version;
  }
  return index.byKey.get(dep)?.version ?? null;
}

async function collectWorkspaces(root, lock, index) {
  const rootPkg = await readJson(path.join(root, "package.json"));
  if (!rootPkg) {
    throw new Error("package.json not found in the current directory (run from the repo root).");
  }

  const patterns = Array.isArray(rootPkg.workspaces)
    ? rootPkg.workspaces
    : (rootPkg.workspaces?.packages ?? []);

  const dirs = [root, ...(await expandWorkspaceGlobs(root, patterns))];
  const workspaces = [];

  for (const dir of dirs) {
    const pkg = await readJson(path.join(dir, "package.json"));
    if (!pkg) {
      continue;
    }
    const rel = toPosix(path.relative(root, dir));
    const name = pkg.name ?? (path.basename(dir) || "root");
    const lockEntry = lock?.workspaces?.[rel] ?? null;
    const deps = {};

    for (const field of DEP_FIELDS) {
      for (const [dep, range] of Object.entries(pkg[field] ?? {})) {
        (deps[field] ??= []).push({
          name: dep,
          range,
          resolved: range.startsWith("workspace:") ? "workspace" : resolveVersion(index, name, dep),
          exactPin: /^\d+\.\d+\.\d+(-[\w.]+)?$/.test(range),
        });
      }
    }

    workspaces.push({
      name,
      path: rel || ".",
      private: Boolean(pkg.private),
      inLockfile: lock ? Boolean(lockEntry) : null,
      overrides: rel === "" ? (pkg.overrides ?? pkg.resolutions ?? {}) : undefined,
      ...deps,
    });
  }

  return workspaces.sort((a, b) => a.path.localeCompare(b.path));
}

// Lockfile key "a/b/c" means c nested under b nested under a (or under workspace "a").
function lockPathOf(key, entryName) {
  const parentKey = key.endsWith(`/${entryName}`) ? key.slice(0, -(entryName.length + 1)) : "";
  return parentKey ? `${parentKey} > ${entryName}` : entryName;
}

function crossReferenceAudit(audit, workspaces, index) {
  const findings = [];

  for (const [pkgName, advisories] of Object.entries(audit ?? {})) {
    if (!Array.isArray(advisories)) {
      continue;
    }
    const installed = (index.byName.get(pkgName) ?? []).map((e) => ({
      version: e.version,
      lockKey: e.key,
      lockPath: lockPathOf(e.key, pkgName),
    }));

    const declaredBy = [];
    for (const ws of workspaces) {
      for (const field of DEP_FIELDS) {
        const hit = (ws[field] ?? []).find((d) => d.name === pkgName);
        if (hit) {
          declaredBy.push({ workspace: ws.path, field, range: hit.range, resolved: hit.resolved });
        }
      }
    }

    const severities = advisories.map((a) => a.severity);
    const worst = SEVERITY_ORDER.find((s) => severities.includes(s)) ?? "unknown";

    findings.push({
      name: pkgName,
      worstSeverity: worst,
      direct: declaredBy.length > 0,
      declaredBy,
      installed,
      advisories: advisories.map((a) => ({
        id: a.id,
        ghsa: (a.url ?? "").match(/GHSA-[\w-]+/)?.[0] ?? null,
        url: a.url,
        severity: a.severity,
        vulnerableVersions: a.vulnerable_versions,
        title: a.title,
      })),
    });
  }

  findings.sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.worstSeverity) - SEVERITY_ORDER.indexOf(b.worstSeverity),
  );

  const bySeverity = Object.fromEntries(SEVERITY_ORDER.slice(0, 4).map((s) => [s, 0]));
  for (const f of findings) {
    for (const a of f.advisories) {
      if (a.severity in bySeverity) {
        bySeverity[a.severity] += 1;
      }
    }
  }

  return {
    packages: findings.length,
    advisories: findings.reduce((n, f) => n + f.advisories.length, 0),
    bySeverity,
    findings,
  };
}

function renderMarkdown(result) {
  const lines = [
    "# Inventário de dependências — monorepo (Bun)",
    "",
    `- Root: \`${result.root}\``,
    `- Lockfile: \`${result.lockfile ?? "ausente"}\``,
    `- Gerado em: ${result.generatedAt}`,
    `- Workspaces: ${result.totals.workspaces} | deps: ${result.totals.dependencies} | devDeps: ${result.totals.devDependencies} | pacotes no lockfile: ${result.totals.lockPackages}`,
    "",
  ];

  for (const ws of result.workspaces) {
    lines.push(`## \`${ws.name}\` (\`${ws.path}\`)`, "");
    for (const field of DEP_FIELDS) {
      const deps = ws[field];
      if (!deps?.length) {
        continue;
      }
      lines.push(`**${field}:**`, "");
      lines.push("| Pacote | Range declarado | Resolvido (bun.lock) |");
      lines.push("| ------ | --------------- | -------------------- |");
      for (const d of deps) {
        lines.push(`| \`${d.name}\` | \`${d.range}\` | ${d.resolved ?? "—"} |`);
      }
      lines.push("");
    }
    if (ws.overrides && Object.keys(ws.overrides).length) {
      lines.push(`**overrides:** \`${JSON.stringify(ws.overrides)}\``, "");
    }
  }

  if (result.audit) {
    const a = result.audit;
    lines.push("## Cruzamento com `bun audit --json`", "");
    lines.push(
      `- Pacotes vulneráveis: ${a.packages} | advisories: ${a.advisories} | critical ${a.bySeverity.critical}, high ${a.bySeverity.high}, moderate ${a.bySeverity.moderate}, low ${a.bySeverity.low}`,
      "",
    );
    lines.push("| Pacote | Pior severidade | Direto? | Declarado em | Instalado (caminho no lockfile) | Advisories |");
    lines.push("| ------ | --------------- | ------- | ------------ | ------------------------------- | ---------- |");
    for (const f of a.findings) {
      const declared = f.declaredBy.map((d) => `${d.workspace} (${d.field}: ${d.range})`).join("; ") || "—";
      const installed = f.installed.map((i) => `${i.version} (${i.lockPath})`).join("; ") || "—";
      lines.push(
        `| \`${f.name}\` | ${f.worstSeverity} | ${f.direct ? "sim" : "não"} | ${declared} | ${installed} | ${f.advisories.length} |`,
      );
    }
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}

async function writeOut(file, content) {
  const resolved = path.resolve(file);
  await mkdir(path.dirname(resolved), { recursive: true });
  await writeFile(resolved, content, "utf8");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = process.cwd();

  const lockPath = path.resolve(root, args.lock);
  const lock = await readJson(lockPath, { jsonc: true });
  const index = indexLockPackages(lock);
  const workspaces = await collectWorkspaces(root, lock, index);

  let audit = null;
  if (args.audit) {
    const auditJson = await readJson(path.resolve(args.audit));
    if (!auditJson || typeof auditJson !== "object" || Array.isArray(auditJson)) {
      console.error(`Invalid or missing audit file: ${args.audit}`);
      process.exit(2);
    }
    audit = crossReferenceAudit(auditJson, workspaces, index);
  }

  const result = {
    generatedAt: new Date().toISOString(),
    root: toPosix(root),
    lockfile: lock ? toPosix(path.relative(root, lockPath)) : null,
    lockfileVersion: lock?.lockfileVersion ?? null,
    workspaces,
    totals: {
      workspaces: workspaces.length,
      dependencies: workspaces.reduce((sum, ws) => sum + (ws.dependencies?.length ?? 0), 0),
      devDependencies: workspaces.reduce((sum, ws) => sum + (ws.devDependencies?.length ?? 0), 0),
      lockPackages: index.byKey.size,
    },
    audit,
  };

  const markdown = renderMarkdown(result);

  if (args.json) {
    await writeOut(args.json, `${JSON.stringify(result, null, 2)}\n`);
  }
  if (args.md) {
    await writeOut(args.md, markdown);
  }
  if (!args.json && !args.md) {
    console.log(markdown);
  }

  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
