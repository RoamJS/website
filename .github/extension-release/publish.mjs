import { lstat, readFile, appendFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { put } from "@vercel/blob";

const FILES = [
  { name: "README.md", required: true },
  { name: "CHANGELOG.md", required: false },
  { name: "extension.css", required: false },
  { name: "extension.js", required: true },
];

const validateSlug = (value, label) => {
  if (!/^[a-z0-9]+(?:-+[a-z0-9]+)*$/.test(value)) {
    throw new Error(label + " must be a URL-safe slug, such as live-edits or codex--preview.");
  }
};

export const releasePrefix = ({ app, branch = "" }) => {
  validateSlug(app, "App");
  if (branch) validateSlug(branch, "Branch");
  return ["releases", app, branch].filter(Boolean).join("/");
};

export const publishRelease = async ({ app, branch, directory, upload = put }) => {
  const prefix = releasePrefix({ app, branch });
  const artifacts = [];
  for (const { name, required } of FILES) {
    const file = path.join(directory, name);
    const stats = await lstat(file).catch((error) => {
      if (error.code === "ENOENT" && !required) return null;
      if (error.code === "ENOENT") throw new Error("Missing required release file: " + name);
      throw error;
    });
    if (!stats) continue;
    if (!stats.isFile() || stats.size === 0) {
      throw new Error("Release file must be a nonempty regular file: " + name);
    }
    artifacts.push({ name, content: await readFile(file) });
  }

  for (const { name, content } of artifacts) {
    await upload(prefix + "/" + name, content, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 60,
    });
  }
  return "https://roamjs.com/" + prefix + "/";
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = await publishRelease({
    app: process.env.RELEASE_APP ?? "",
    branch: process.env.RELEASE_BRANCH,
    directory: process.env.RELEASE_DIRECTORY ?? "",
  });
  console.log("Release URL " + url);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, "Install URL: " + url + "\n");
  }
}
