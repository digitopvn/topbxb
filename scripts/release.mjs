// Work out the next GitHub Release from conventional commits.
// Usage: node scripts/release.mjs beta|stable [--publish]. Without --publish it only prints the plan.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const [channel, flag] = process.argv.slice(2);
if (!["beta", "stable"].includes(channel))
  throw Error("Choose beta or stable.");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const version = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
const tags = git("tag", "--list", "v*", "--merged", "HEAD", "--sort=-v:refname")
  .split("\n")
  .filter(Boolean);
const stable = tags.find((tag) => /^v\d+\.\d+\.\d+$/.test(tag));

// Before the first stable tag, main marks what is already released.
const read = (from) =>
  git("log", "--no-merges", "--format=%h%x1f%s%x1f%b%x1e", `${from}..HEAD`)
    .split("\x1e")
    .map((entry) => entry.trim().split("\x1f"))
    .filter(([sha]) => sha)
    .map(([sha, subject, body = ""]) => {
      const [, type = "other", scope = "", bang = "", text = subject] =
        subject.match(/^(\w+)(?:\(([^)]+)\))?(!)?: (.+)$/) ?? [];
      return {
        sha,
        type,
        scope,
        text,
        breaking: !!bang || /^BREAKING CHANGE:/m.test(body),
      };
    });
const releasable = (commits) =>
  commits.some((c) => c.breaking || ["feat", "fix", "perf"].includes(c.type));

const previous = tags.find((t) => /^v\d+\.\d+\.\d+-beta\.\d+$/.test(t));

let tag, commits;
if (channel === "stable") {
  tag = `v${version}`;
  if (git("tag", "--list", tag))
    done(
      `${tag} already exists. Raise the version in package.json to release again.`,
    );
  const tested = previous?.slice(1).split("-")[0];
  if (tested && !git("tag", "--list", `v${tested}`) && tested !== version)
    throw Error(
      `The betas are ${tested}. Set that version in package.json and src/app.ts before releasing.`,
    );
  commits = read(
    stable ?? git("rev-list", "--max-parents=0", "HEAD").split("\n")[0],
  );
} else {
  const pending = read(stable ?? "origin/main");
  commits = previous ? read(previous) : pending;
  if (!releasable(commits))
    done("No feature, fix or performance change since the last release.");
  const [major, minor, patch] = (stable?.slice(1) ?? version)
    .split(".")
    .map(Number);
  // Below 1.0 a breaking change raises the minor version.
  const next =
    pending.some((c) => c.breaking) && major
      ? [major + 1, 0, 0]
      : pending.some((c) => c.breaking || c.type === "feat")
        ? [major, minor + 1, 0]
        : [major, minor, patch + 1];
  const base = `v${next.join(".")}-beta.`;
  const last = Math.max(
    0,
    ...git("tag", "--list", `${base}*`)
      .split("\n")
      .map((t) => Number(t.slice(base.length)) || 0),
  );
  tag = base + (last + 1);
}

const sections = [
  ["Breaking changes", (c) => c.breaking],
  ["Features", (c) => !c.breaking && c.type === "feat"],
  ["Fixes", (c) => !c.breaking && c.type === "fix"],
  ["Performance", (c) => !c.breaking && c.type === "perf"],
];
const notes =
  sections
    .map(([title, match]) => [title, commits.filter(match)])
    .filter(([, items]) => items.length)
    .map(
      ([title, items]) =>
        `## ${title}\n\n${items.map((c) => `- ${c.scope ? `**${c.scope}:** ` : ""}${c.text} (${c.sha})`).join("\n")}`,
    )
    .join("\n\n") || "Maintenance only.";

console.log(`${tag}\n\n${notes}`);
if (flag === "--publish")
  execFileSync(
    "gh",
    [
      "release",
      "create",
      tag,
      "--target",
      git("rev-parse", "HEAD"),
      "--title",
      tag,
      "--notes-file",
      "-",
      ...(channel === "beta" ? ["--prerelease"] : ["--latest"]),
    ],
    { input: notes, stdio: ["pipe", "inherit", "inherit"] },
  );

function done(message) {
  console.log(message);
  process.exit(0);
}
