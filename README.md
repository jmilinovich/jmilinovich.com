# mili.dev

John Milinovich's personal site: essays, talks, projects and generative art. It is a static [Astro](https://astro.build) site, live at [mili.dev](https://mili.dev). The old domain, jmilinovich.com, redirects there.

## Run it

You need Node 22.12 or later (`.nvmrc` pins 22) and git.

```sh
npm ci
npm run dev
```

Open http://localhost:4321.

## Build it

```sh
npm run build
npm run preview
```

`npm run build` does three things:

1. Draws a share image and an 8-second video for each essay, into `public/og/`. The first build takes the longest. Later builds reuse the videos.
2. Builds the site into `dist/`.
3. Checks the onward links under each essay and the share images and videos. A failed check fails the build.

`npm run preview` serves `dist/` at http://localhost:4321.

## Test it

The Playwright tests check that pages share the same styles, that links and images work, and that the art generator runs. They test the built site, so build first.

```sh
npx playwright install chromium   # once
npm run build
npx playwright test --project="Desktop Chrome"
```

Leave out `--project` to test at phone width too. Screenshots go to `screenshots/`.

Stop `npm run dev` first. The tests reuse whatever is running on port 4321.

## Add an essay

1. Create `src/content/writing/my-essay.md`. The filename becomes the URL: `/writing/my-essay`.
2. Start the file with a title and a date, both in double quotes. The build fails without the quotes.

   ```md
   ---
   title: "My essay"
   date: "2027-01-15"
   ---

   The first paragraph.
   ```

3. Put images in `public/images/posts/` and link to them from the root: `![What the image shows](/images/posts/my-image.png)`.
4. Read it at http://localhost:4321/writing/my-essay, then run `npm run build`.

The home page, `/writing`, the RSS feed and the sitemap pick up the essay on their own. A future date does not hold an essay back.

Optional settings, in the same block as the title:

| Setting | Effect |
| :-- | :-- |
| `description: "..."` | Text for search results and share cards. The default is the first paragraph. |
| `draft: true` | Leaves the essay out of the site, including `npm run dev`. The file is still public in this repository. |
| `unlisted: true` | Publishes the page at its URL, but keeps it off the lists, RSS and sitemap. |
| `related: ["slug-one", "slug-two", "slug-three"]` | Replaces the three automatic links under the essay. Use all three. |

## Deploy it

Netlify builds the site with `npm run build` and publishes `dist/`. [`netlify.toml`](netlify.toml) holds the build settings, headers and redirects.

A [GitHub Action](.github/workflows/update-contributions.yml) updates `public/data/contributions.json`, which feeds the drawing on the home page. It runs every Monday and commits to the default branch.

## Change the design

Read [`DESIGN.md`](DESIGN.md) first. It sets the rules for every page. [`design-tokens.json`](design-tokens.json) holds the values, and [`GOAL.md`](GOAL.md) lists the checks a change must pass.
