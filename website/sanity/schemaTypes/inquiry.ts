import { defineField, defineType } from "sanity";

export const inquiry = defineType({
  name: "inquiry",
  title: "Inquiry",
  type: "document",
  fields: [
    defineField({ name: "fullName", title: "Full Name", type: "string", validation: (r) => r.required() }),
    defineField({ name: "email", title: "Email", type: "string", validation: (r) => r.required().email() }),
    defineField({ name: "phone", title: "Phone", type: "string" }),
    defineField({ name: "company", title: "Company", type: "string" }),
    defineField({ name: "country", title: "Country", type: "string" }),
    defineField({
      name: "preferredLanguage",
      title: "Preferred Language",
      type: "string",
      options: {
        list: [
          { title: "English", value: "en" },
          { title: "Russian", value: "ru" },
          { title: "French", value: "fr" },
          { title: "Haitian Creole", value: "ht" },
        ],
      },
      initialValue: "en",
    }),
    defineField({ name: "serviceType", title: "Service Type", type: "string" }),
    defineField({
      name: "projectDescription",
      title: "Project Description",
      type: "text",
      rows: 6,
      validation: (r) => r.required(),
    }),
    defineField({ name: "budget", title: "Budget", type: "string" }),
    defineField({ name: "deliveryDate", title: "Desired Delivery Date", type: "string" }),
    defineField({ name: "referenceLinks", title: "Reference Links", type: "text", rows: 3 }),
    defineField({ name: "preferredContact", title: "Preferred Contact Method", type: "string" }),
    defineField({
      name: "status",
      title: "Status",
      type: "string",
      options: {
        list: [
          { title: "New", value: "new" },
          { title: "In Progress", value: "in-progress" },
          { title: "Closed", value: "closed" },
        ],
        layout: "radio",
      },
      initialValue: "new",
    }),
    defineField({
      name: "createdAt",
      title: "Created At",
      type: "datetime",
      initialValue: () => new Date().toISOString(),
    }),
  ],
  orderings: [
    {
      title: "Newest",
      name: "createdAtDesc",
      by: [{ field: "createdAt", direction: "desc" }],
    },
  ],
  preview: {
    select: {
      title: "fullName",
      subtitle: "serviceType",
      status: "status",
    },
    prepare({ title, subtitle, status }) {
      return {
        title,
        subtitle: [status, subtitle].filter(Boolean).join(" · "),
      };
    },
  },
});
