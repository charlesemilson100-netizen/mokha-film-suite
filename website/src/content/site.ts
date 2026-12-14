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
  logoUrl: "",
  portraitUrl:
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80",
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
    deepBlack: "#0A0E14",
    charcoal: "#121820",
    warmWhite: "#F4F8FC",
    mocha: "#5B7C99",
    champagne: "#6EC8FF",
    softGray: "#8FA3B8",
    adminBlue: "#4EB8FF",
    adminRed: "#FF5C6C",
    accent: "#6EC8FF",
    accentSoft: "#A8E0FF",
  },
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
  showreelYoutubeId: "f7GFt0RNqNY",
  showreelVideoUrl: "",
  heroPoster:
    "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=2400&q=80",
  youtubeChannelId: "",
  youtubePlaylistId: "",
  autoSyncEnabled: true,
};
