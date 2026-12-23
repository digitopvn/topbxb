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
// Look at every tag: a squash into main leaves the beta tags outside its history.
const tags = git("tag", "--list", "v*", "--sort=-v:refname")
  .split("\n")
  .filter(Boolean);
const stable = tags.find((tag) => /^v\d+\.\d+\.\d+$/.test(tag));
const beta = /^v(\d+\.\d+\.\d+)-beta\.\d+$/;
const parts = (value) => value.split(".").map(Number);
const above = (a, b) =>
  parts(a).reduce((order, part, i) => order || part - parts(b)[i], 0) > 0;
// package.json names the next version once it is raised above the last stable release.
const raised = !stable || above(version, stable.slice(1));

// Before the first stable tag, main marks what is already released.
const read = (from, ...without) =>
  git(
    "log",
    "--no-merges",
    "--format=%h%x1f%s%x1f%b%x1e",
    `${from}..HEAD`,
    ...without,
  )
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

// Squashes leave released work outside the stable tag's history, but its betas still mark it.
const released = tags
  .filter(
    (t) => stable && beta.test(t) && !above(t.match(beta)[1], stable.slice(1)),
  )
  .map((t) => `^${t}`);
// A patch on the last stable version may ship while a later version is in beta.
const hotfix =
  stable && version === stable.slice(1).replace(/\d+$/, (patch) => +patch + 1);

let tag, commits;
if (channel === "stable") {
  tag = `v${version}`;
  if (tags.includes(tag))
    done(
      `${tag} already exists. Raise the version in package.json to release again.`,
    );
  const tested = tags
    .map((t) => t.match(beta)?.[1])
    .filter(Boolean)
    .reduce((a, b) => (a && !above(b, a) ? a : b), "");
  if (
    !raised ||
    (!hotfix && tested && !tags.includes(`v${tested}`) && tested !== version)
  )
    throw Error(
      `Set the tested version ${tested || "above " + stable} in package.json and the server responses first.`,
    );
  commits = read(
    stable ?? git("rev-list", "--max-parents=0", "HEAD").split("\n")[0],
    ...released,
  );
} else {
  const pending = read(stable ?? "origin/main", ...released);
  const previous = git(
    "tag",
    "--list",
    "v*-beta.*",
    "--merged",
    "HEAD",
    "--sort=-v:refname",
  )
    .split("\n")
    .find((t) => beta.test(t));
  commits =
    previous && (!stable || above(previous.match(beta)[1], stable.slice(1)))
      ? read(previous)
      : pending;
  if (!releasable(commits))
    done("No feature, fix or performance change since the last release.");
  let next = version;
  if (!raised) {
    const [major, minor, patch] = parts(stable.slice(1));
    const breaking = pending.some((c) => c.breaking);
    // Below 1.0 a breaking change raises the minor version.
    next =
      breaking && major
        ? `${major + 1}.0.0`
        : breaking || pending.some((c) => c.type === "feat")
          ? `${major}.${minor + 1}.0`
          : `${major}.${minor}.${patch + 1}`;
  }
  const base = `v${next}-beta.`;
  tag =
    base +
    (1 +
      Math.max(
        0,
        ...tags
          .filter((t) => t.startsWith(base))
          .map((t) => Number(t.slice(base.length)) || 0),
      ));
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
        `## ${title}\n\n${items.map((c) => `- ${c.scope ? `**${c.scope}:** ` : ""}${c.text.replaceAll("@", "@\u200b")} (${c.sha})`).join("\n")}`,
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
