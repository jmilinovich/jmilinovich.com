import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const writing = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/writing" }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    // Search and share-card description. Absent, the page uses the first paragraph.
    description: z.string().optional(),
    image: z.string().optional(),
    tags: z.array(z.string()).optional(),
    draft: z.boolean().optional(),
    // page still builds and is reachable by URL, just kept off every listing
    unlisted: z.boolean().optional(),
    // Override the computed onward picks (src/lib/kinship.js) for this essay.
    // Absent on almost every post by design — only set where the contact sheet
    // showed computation genuinely losing. Unknown slugs fail the build.
    related: z.array(z.string()).optional(),
  }),
});

// One folder per piece: index.md (the words) and cover, plus by convention an art.svg (a drawing,
// inlined as the work so its layers can be shown and hidden) and a generator.js (draws new ones in
// the browser). Photography needs neither: index.md, a cover, and photos inline in the text.
// See DESIGN.md §The art section.
const art = defineCollection({
  loader: glob({ pattern: "*/index.md", base: "./src/content/art", generateId: ({ entry }) => entry.split('/')[0] }),
  schema: ({ image }) => z.object({
    title: z.string(),
    date: z.string(),
    number: z.string().optional(), // the studio's catalogue number, e.g. bantam's "008"
    medium: z.string(),
    cover: image(),
    alt: z.string(),
    caption: z.string().optional(), // under the work as the page first shows it
    // Parts of the drawing a reader can hide: each id names an element in the SVG
    toggles: z.array(z.object({ id: z.string(), label: z.string() })).default([]),
    comparison: z.object({ show: z.string(), hide: z.string() }).optional(),
    draft: z.boolean().optional(),
  }),
});

export const collections = { writing, art };
