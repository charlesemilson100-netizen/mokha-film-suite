import type { SiteSettings } from "@/lib/types";

export const siteSettings: SiteSettings = {
  siteName: "Mr RE",
  personName: "Charles Emilson",
  studioName: "MOKHA FILM",
  tagline: "Filmmaker. Creative Director. AI Visual Storyteller.",
  headlineSupporting: "Filmmaker. Creative Director.\nAI Visual Storyteller.",
  description:
    "I create cinematic films, commercials and AI-powered visual experiences that help people and brands tell unforgettable stories.",
  location: "Astrakhan, Russia",
  availableWorldwide: true,
  languages: ["en", "ru", "fr", "ht"],
  socials: {
    youtube: "https://www.youtube.com/@mokhafilm/videos",
    instagram: "https://www.instagram.com/realisateuremilson/",
    photographySite: "https://mokhafilm.ru/",
    whatsapp: "",
    telegram: "",
    email: "",
    phone: "",
  },
  theme: {
    deepBlack: "#0C0B0A",
    charcoal: "#171513",
    warmWhite: "#F4F1EC",
    mocha: "#8B6B5A",
    champagne: "#C9A87C",
    softGray: "#9A948C",
    adminBlue: "#4A9EFF",
    adminRed: "#E15B4F",
  },
  youtubeChannelId: "",
  youtubePlaylistId: "",
  seo: {
    title: "Mr RE — Charles Emilson | Filmmaker & AI Visual Storyteller",
    description:
      "Cinematic films, commercials, photography and AI-powered visual experiences by Charles Emilson (MOKHA FILM). Based in Russia, available worldwide.",
    ogImage: "/og-default.jpg",
  },
  analytics: {
    gaId: "",
    metaPixelId: "",
  },
  sectionVisibility: {
    selectedWork: true,
    introduction: true,
    whatIDo: true,
    aiStudio: true,
    behindTheScenes: true,
    process: true,
    testimonials: false,
    finalCta: true,
  },
  // Temporary demo showreel — replace with your official showreel ID in admin
  showreelYoutubeId: "f7GFt0RNqNY",
  heroPoster:
    "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=2400&q=80",
};
