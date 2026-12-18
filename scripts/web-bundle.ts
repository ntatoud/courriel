import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";

interface Size {
  readonly bytes: number;
  readonly gzip: number;
}

interface Measure {
  readonly commit: string;
  readonly files: Readonly<Record<string, Size>>;
}

const CLIENT = "apps/web/dist/client";

const VITE_HASH = /-[\w-]{8}(?=\.\w+$)/u;

const KINDS = new Map([
  [".css", "CSS"],
  [".gif", "Images"],
  [".jpg", "Images"],
  [".js", "JavaScript"],
  [".png", "Images"],
  [".svg", "Images"],
  [".webp", "Images"],
  [".woff2", "Fonts"],
]);

const SHOWN_FILES = 10;

const KILOBYTE = 1000;

const NONE: Size = { bytes: 0, gzip: 0 };

const kindOf = (file: string) => KINDS.get(path.extname(file)) ?? "Other";

const add = (left: Size, right: Size) =>
  ({
    bytes: left.bytes + right.bytes,
    gzip: left.gzip + right.gzip,
  }) satisfies Size;

const measureFile = (file: string) => {
  const content = readFileSync(file);

  return {
    bytes: content.length,
    gzip: gzipSync(content).length,
  } satisfies Size;
};

const measure = (commit: string) => {
  const files: Record<string, Size> = {};

  for (const entry of readdirSync(CLIENT, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isFile()) {
      const file = path.join(entry.parentPath, entry.name);
      const name = path.relative(CLIENT, file).replace(VITE_HASH, "");
      files[name] = add(files[name] ?? NONE, measureFile(file));
    }
  }

  return { commit, files } satisfies Measure;
};

const isMeasure = (value: unknown): value is Measure =>
  typeof value === "object" &&
  value !== null &&
  "commit" in value &&
  "files" in value;

const readBaseline = (file: string | undefined) => {
  const parsed: unknown =
    file !== undefined && existsSync(file)
      ? JSON.parse(readFileSync(file, "utf-8"))
      : undefined;

  return isMeasure(parsed) ? parsed : undefined;
};

const byKind = (files: Readonly<Record<string, Size>>) => {
  const kinds = new Map<string, Size>();

  for (const [name, size] of Object.entries(files)) {
    kinds.set(kindOf(name), add(kinds.get(kindOf(name)) ?? NONE, size));
  }

  return kinds;
};

const kilobytes = (bytes: number) => `${(bytes / KILOBYTE).toFixed(1)} kB`;

const signed = (change: number) =>
  change === 0
    ? "="
    : `${change > 0 ? "+" : "−"}${kilobytes(Math.abs(change))}`;

const delta = (now: number, before: number | undefined) => {
  if (before === undefined) {
    return "new";
  }

  return now === 0 ? "removed" : signed(now - before);
};

const kindRows = (head: Measure, base: Measure | undefined) => {
  const before = base === undefined ? undefined : byKind(base.files);

  return [...byKind(head.files)]
    .toSorted(([, left], [, right]) => right.gzip - left.gzip)
    .map(([kind, size]) => {
      const versus =
        before === undefined ? "" : delta(size.gzip, before.get(kind)?.gzip);

      return `| ${kind} | ${kilobytes(size.bytes)} | ${kilobytes(size.gzip)} | ${versus} |`;
    });
};

const change = ({ before, now }: { before?: number; now: number }) =>
  Math.abs(now - (before ?? 0));

const gzipIn = (build: Measure, name: string) => build.files[name]?.gzip ?? 0;

const changedFiles = (head: Measure, base: Measure) =>
  [...new Set([...Object.keys(head.files), ...Object.keys(base.files)])]
    .flatMap((name) => {
      const entry = {
        before: base.files[name]?.gzip,
        name,
        now: gzipIn(head, name),
      };

      return entry.before === entry.now ? [] : [entry];
    })
    .toSorted((left, right) => change(right) - change(left));

const fileSection = (head: Measure, base: Measure) => {
  const changed = changedFiles(head, base);

  if (changed.length === 0) {
    return ["No file changed size."];
  }

  const more =
    changed.length > SHOWN_FILES
      ? [`+${changed.length - SHOWN_FILES} more files changed size.`]
      : [];

  return [
    "| File | gzip | vs main |",
    "| --- | --: | --: |",
    ...changed
      .slice(0, SHOWN_FILES)
      .map(
        ({ before, name, now }) =>
          `| \`${name}\` | ${kilobytes(now)} | ${delta(now, before)} |`
      ),
    ...more,
  ];
};

const report = (head: Measure, base: Measure | undefined) => {
  const against =
    base === undefined
      ? "No build of `main` to compare with yet."
      : `Against \`main\` at \`${base.commit}\`.`;

  const files =
    base === undefined
      ? []
      : ["", "### Files that changed size", "", ...fileSection(head, base)];

  return [
    "## Web bundle",
    "",
    `The client build of \`apps/web\` at \`${head.commit}\`. ${against}`,
    "",
    "| Kind | Size | gzip | vs main |",
    "| --- | --: | --: | --: |",
    ...kindRows(head, base),
    ...files,
    "",
  ].join("\n");
};

const { values } = parseArgs({
  options: {
    baseline: { type: "string" },
    commit: { default: "HEAD", type: "string" },
    write: { type: "string" },
  },
});

const head = measure(values.commit);

if (values.write !== undefined) {
  writeFileSync(values.write, `${JSON.stringify(head)}\n`);
}

process.stdout.write(report(head, readBaseline(values.baseline)));
