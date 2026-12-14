import { defineField, defineType } from "sanity";

export const siteSettings = defineType({
  name: "siteSettings",
  title: "Site Settings",
  type: "document",
  fields: [
    defineField({ name: "siteName", title: "Site / Brand Name", type: "string", validation: (r) => r.required() }),
    defineField({ name: "personName", title: "Person Name", type: "string", validation: (r) => r.required() }),
    defineField({ name: "studioName", title: "Studio Name", type: "string" }),
    defineField({ name: "tagline", title: "Tagline", type: "string" }),
    defineField({ name: "headlineSupporting", title: "Supporting Headline", type: "text", rows: 3 }),
    defineField({ name: "description", title: "Site Description", type: "text", rows: 4 }),
    defineField({ name: "location", title: "Location", type: "string" }),
    defineField({ name: "availableWorldwide", title: "Available Worldwide", type: "boolean", initialValue: true }),
    defineField({
      name: "languages",
      title: "Languages",
      type: "array",
      of: [{ type: "string" }],
      options: {
        list: [
          { title: "English", value: "en" },
          { title: "Russian", value: "ru" },
          { title: "French", value: "fr" },
          { title: "Haitian Creole", value: "ht" },
        ],
      },
    }),
    defineField({
      name: "socials",
      title: "Socials & Contact",
      type: "object",
      fields: [
        defineField({ name: "youtube", type: "url", title: "YouTube" }),
        defineField({ name: "instagram", type: "url", title: "Instagram" }),
        defineField({ name: "photographySite", type: "url", title: "Photography Site" }),
        defineField({ name: "whatsapp", type: "string", title: "WhatsApp" }),
        defineField({ name: "telegram", type: "string", title: "Telegram" }),
        defineField({ name: "email", type: "string", title: "Email" }),
        defineField({ name: "phone", type: "string", title: "Phone" }),
      ],
    }),
    defineField({
      name: "theme",
      title: "Theme Colors",
      type: "object",
      fields: [
        defineField({ name: "deepBlack", type: "string", title: "Deep Black" }),
        defineField({ name: "charcoal", type: "string", title: "Charcoal" }),
        defineField({ name: "warmWhite", type: "string", title: "Warm White" }),
        defineField({ name: "mocha", type: "string", title: "Mocha" }),
        defineField({ name: "champagne", type: "string", title: "Champagne" }),
        defineField({ name: "softGray", type: "string", title: "Soft Gray" }),
        defineField({ name: "adminBlue", type: "string", title: "Admin Blue" }),
        defineField({ name: "adminRed", type: "string", title: "Admin Red" }),
      ],
    }),
    defineField({
      name: "seo",
      title: "SEO Defaults",
      type: "object",
      fields: [
        defineField({ name: "title", type: "string", title: "Default Title" }),
        defineField({ name: "description", type: "text", title: "Default Description", rows: 3 }),
        defineField({ name: "ogImage", type: "string", title: "Default OG Image Path / URL" }),
      ],
    }),
    defineField({
      name: "analytics",
      title: "Analytics IDs",
      type: "object",
      fields: [
        defineField({ name: "gaId", type: "string", title: "Google Analytics ID" }),
        defineField({ name: "metaPixelId", type: "string", title: "Meta Pixel ID" }),
      ],
    }),
    defineField({
      name: "sectionVisibility",
      title: "Homepage Section Visibility",
      type: "object",
      fields: [
        defineField({ name: "selectedWork", type: "boolean", title: "Selected Work", initialValue: true }),
        defineField({ name: "introduction", type: "boolean", title: "Introduction", initialValue: true }),
        defineField({ name: "whatIDo", type: "boolean", title: "What I Do", initialValue: true }),
        defineField({ name: "aiStudio", type: "boolean", title: "AI Studio", initialValue: true }),
        defineField({ name: "behindTheScenes", type: "boolean", title: "Behind the Scenes", initialValue: true }),
        defineField({ name: "process", type: "boolean", title: "Process", initialValue: true }),
        defineField({ name: "testimonials", type: "boolean", title: "Testimonials", initialValue: false }),
        defineField({ name: "finalCta", type: "boolean", title: "Final CTA", initialValue: true }),
      ],
    }),
    defineField({ name: "showreelYoutubeId", title: "Showreel YouTube ID", type: "string" }),
    defineField({
      name: "heroPoster",
      title: "Hero Poster",
      type: "image",
      options: { hotspot: true },
    }),
  ],
  preview: {
    select: { title: "siteName", subtitle: "personName" },
  },
});
