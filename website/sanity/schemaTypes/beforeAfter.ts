import { defineField, defineType } from "sanity";

export const beforeAfter = defineType({
  name: "beforeAfter",
  title: "Before / After",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Title", type: "string", validation: (r) => r.required() }),
    defineField({
      name: "beforeImage",
      title: "Before Image",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({
      name: "afterImage",
      title: "After Image",
      type: "image",
      options: { hotspot: true },
    }),
    defineField({ name: "beforeImageUrl", title: "Before Image URL (fallback)", type: "url" }),
    defineField({ name: "afterImageUrl", title: "After Image URL (fallback)", type: "url" }),
    defineField({ name: "description", title: "Description", type: "text", rows: 3 }),
    defineField({
      name: "isPlaceholder",
      title: "Temporary Placeholder (not real work)",
      type: "boolean",
      initialValue: false,
    }),
    defineField({ name: "sortOrder", title: "Sort Order", type: "number", initialValue: 100 }),
  ],
  preview: {
    select: {
      title: "title",
      media: "afterImage",
      placeholder: "isPlaceholder",
    },
    prepare({ title, media, placeholder }) {
      return {
        title: placeholder ? `[PLACEHOLDER] ${title}` : title,
        media,
      };
    },
  },
});
