import { defineField, defineType } from "sanity";

export const project = defineType({
  name: "project",
  title: "Project",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Title", type: "string", validation: (r) => r.required() }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      options: { source: "title", maxLength: 96 },
      validation: (r) => r.required(),
    }),
    defineField({
      name: "category",
      title: "Category",
      type: "string",
      options: {
        list: [
          { title: "Films", value: "films" },
          { title: "Commercials", value: "commercials" },
          { title: "Music Videos", value: "music-videos" },
          { title: "Real Estate", value: "real-estate" },
          { title: "AI Productions", value: "ai-productions" },
          { title: "Photography", value: "photography" },
          { title: "Social Media", value: "social-media" },
          { title: "Motion Graphics", value: "motion-graphics" },
          { title: "Behind the Scenes", value: "behind-the-scenes" },
        ],
        layout: "dropdown",
      },
      validation: (r) => r.required(),
    }),
    defineField({ name: "year", title: "Year", type: "number", validation: (r) => r.required().min(1990).max(2100) }),
    defineField({ name: "role", title: "Role", type: "string" }),
    defineField({ name: "client", title: "Client (optional)", type: "string" }),
    defineField({
      name: "status",
      title: "Status",
      type: "string",
      options: {
        list: [
          { title: "Published", value: "published" },
          { title: "Personal", value: "personal" },
          { title: "Experimental", value: "experimental" },
          { title: "Concept", value: "concept" },
        ],
        layout: "radio",
      },
      initialValue: "published",
      validation: (r) => r.required(),
    }),
    defineField({ name: "featured", title: "Featured", type: "boolean", initialValue: false }),
    defineField({ name: "sortOrder", title: "Sort Order", type: "number", initialValue: 100 }),
    defineField({
      name: "coverImage",
      title: "Cover Image",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({ name: "coverImageUrl", title: "Cover Image URL (fallback)", type: "url" }),
    defineField({ name: "youtubeId", title: "YouTube ID", type: "string" }),
    defineField({ name: "vimeoId", title: "Vimeo ID", type: "string" }),
    defineField({
      name: "aspect",
      title: "Aspect",
      type: "string",
      options: {
        list: [
          { title: "Horizontal", value: "horizontal" },
          { title: "Vertical", value: "vertical" },
          { title: "Square", value: "square" },
        ],
        layout: "radio",
      },
      initialValue: "horizontal",
    }),
    defineField({ name: "synopsis", title: "Synopsis", type: "text", rows: 3 }),
    defineField({ name: "description", title: "Description", type: "text", rows: 6 }),
    defineField({ name: "challenge", title: "Challenge", type: "text", rows: 4 }),
    defineField({ name: "approach", title: "Approach", type: "text", rows: 4 }),
    defineField({ name: "process", title: "Process", type: "text", rows: 4 }),
    defineField({
      name: "tools",
      title: "Tools",
      type: "array",
      of: [{ type: "string" }],
    }),
    defineField({
      name: "relatedSlugs",
      title: "Related Project Slugs",
      type: "array",
      of: [{ type: "string" }],
    }),
  ],
  orderings: [
    {
      title: "Sort Order",
      name: "sortOrderAsc",
      by: [{ field: "sortOrder", direction: "asc" }],
    },
    {
      title: "Year, Newest",
      name: "yearDesc",
      by: [{ field: "year", direction: "desc" }],
    },
  ],
  preview: {
    select: {
      title: "title",
      media: "coverImage",
      category: "category",
      year: "year",
      featured: "featured",
    },
    prepare({ title, media, category, year, featured }) {
      return {
        title: featured ? `★ ${title}` : title,
        subtitle: [category, year].filter(Boolean).join(" · "),
        media,
      };
    },
  },
});
