import assert from "node:assert/strict";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { publishRelease, releasePrefix } from "./publish.mjs";

const makeArtifacts = async (context, files) => {
  const directory = await mkdtemp(path.join(tmpdir(), "roamjs-release-"));
  context.after(() => rm(directory, { recursive: true, force: true }));
  await Promise.all(
    Object.entries(files).map(([name, text]) => writeFile(path.join(directory, name), text)),
  );
  return directory;
};

test("uses one stable URL and a separate path for an optional branch", () => {
  assert.equal(releasePrefix({ app: "example-extension" }), "releases/example-extension");
  assert.equal(
    releasePrefix({ app: "example-extension", branch: "codex--test-panel" }),
    "releases/example-extension/codex--test-panel",
  );
  assert.throws(() => releasePrefix({ app: "../example-extension" }), /App must/);
  assert.throws(() => releasePrefix({ app: "example-extension", branch: "codex/test-panel" }), /Branch must/);
});

test("publishes only Roam release files and uploads the JavaScript last", async (context) => {
  const directory = await makeArtifacts(context, {
    "extension.js": "export default {};",
    "README.md": "# Example extension",
    "extension.css": ".example {}",
    "CHANGELOG.md": "# Changelog",
    ".env": "should stay private",
    "extension.js.map": "{}",
    "package.json": "{}",
  });
  const uploads = [];
  const url = await publishRelease({
    app: "example-extension",
    directory,
    upload: async (pathname, content, options) => {
      uploads.push(pathname);
      assert.ok(content.length);
      assert.deepEqual(options, {
        access: "public", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60,
      });
    },
  });
  assert.equal(url, "https://roamjs.com/releases/example-extension/");
  assert.deepEqual(uploads, [
    "releases/example-extension/README.md",
    "releases/example-extension/CHANGELOG.md",
    "releases/example-extension/extension.css",
    "releases/example-extension/extension.js",
  ]);
});

test("accepts a bundle without optional files", async (context) => {
  const directory = await makeArtifacts(context, {
    "extension.js": "export default {};",
    "README.md": "# Example extension",
  });
  const uploads = [];
  await publishRelease({
    app: "example-extension", branch: "preview", directory,
    upload: async (pathname) => { uploads.push(pathname); },
  });
  assert.deepEqual(uploads, [
    "releases/example-extension/preview/README.md",
    "releases/example-extension/preview/extension.js",
  ]);
});

test("validates required files and rejects symlinks before uploading", async (context) => {
  const directory = await makeArtifacts(context, { "README.md": "# Example extension" });
  const upload = async () => { assert.fail("Uploaded an incomplete bundle"); };
  await assert.rejects(publishRelease({ app: "example-extension", directory, upload }), /Missing required release file: extension.js/);
  await symlink(path.join(directory, "README.md"), path.join(directory, "extension.js"));
  await assert.rejects(publishRelease({ app: "example-extension", directory, upload }), /regular file: extension.js/);
});
