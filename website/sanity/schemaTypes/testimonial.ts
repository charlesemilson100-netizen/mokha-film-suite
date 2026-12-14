import { defineField, defineType } from "sanity";

export const testimonial = defineType({
  name: "testimonial",
  title: "Testimonial",
  type: "document",
  fields: [
    defineField({ name: "name", title: "Name", type: "string", validation: (r) => r.required() }),
    defineField({ name: "role", title: "Role / Context", type: "string" }),
    defineField({ name: "quote", title: "Quote", type: "text", rows: 4, validation: (r) => r.required() }),
    defineField({
      name: "published",
      title: "Published",
      type: "boolean",
      initialValue: false,
      description: "Keep unpublished until the quote is real and approved.",
    }),
  ],
  preview: {
    select: { title: "name", subtitle: "role", published: "published" },
    prepare({ title, subtitle, published }) {
      return {
        title: published ? title : `[Draft] ${title}`,
        subtitle,
      };
    },
  },
});
