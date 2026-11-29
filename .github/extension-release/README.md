# RoamJS extension releases

Use this workflow in a plugin repository to publish a Roam developer-extension bundle. It publishes to the existing RoamJS Blob store served by `roamjs.com/releases/`. Both public and private source repositories can call it. Make sure the compiled files are suitable for public access.

Add a repository Actions secret named `BLOB_READ_WRITE_TOKEN` for the RoamJS Blob store. Call the reusable workflow from the plugin repository and pin it to a reviewed commit.

```yaml
name: Publish extension
on:
  push:
    branches: [main]
jobs:
  publish:
    uses: RoamJS/website/.github/workflows/publish-extension.yml@<publisher-commit>
    with:
      app: example-extension
    secrets:
      blob-token: ${{ secrets.BLOB_READ_WRITE_TOKEN }}
```

The workflow runs `npm ci` and `npm run build:roam` by default. Override `build-command` to run the plugin’s checks or use a different build command. Override `artifact-directory` if the build places the files outside `dist`. The publish job uses its own checkout. It receives the Blob credential only for the upload step.

Successful current builds from `main` update `https://roamjs.com/releases/{app}/`. To publish a preview on a trusted branch push or manual run, pass its URL-safe slug as the `branch` input. That build is installed from `https://roamjs.com/releases/{app}/{branch}/`. Use the URL in Roam’s **Load Developer Extensions from URL**. Blob caches can take up to a minute to reflect an update.

The required files are `extension.js` and `README.md`. The publisher also accepts `extension.css` and `CHANGELOG.md`. This workflow publishes early builds independently of Roam Depot.
