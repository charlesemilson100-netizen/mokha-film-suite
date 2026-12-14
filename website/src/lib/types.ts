export type Locale = "en" | "ru" | "fr" | "ht";

export type ProjectCategory =
  | "films"
  | "commercials"
  | "music-videos"
  | "real-estate"
  | "ai-productions"
  | "photography"
  | "social-media"
  | "motion-graphics"
  | "behind-the-scenes";

export type ProjectStatus = "published" | "personal" | "experimental" | "concept";

export type ProjectSource = "seed" | "manual" | "bulk" | "youtube-sync";

export type Project = {
  id: string;
  slug: string;
  title: string;
  category: ProjectCategory;
  year: number;
  role: string;
  client?: string;
  status: ProjectStatus;
  featured: boolean;
  sortOrder: number;
  /** Display thumbnail (custom override wins over YouTube). */
  coverImage: string;
  /** Original YouTube thumbnail URL when synced. */
  youtubeThumb?: string;
  /** Admin-uploaded or pasted custom thumbnail (horizontal 16:9 preferred). */
  customThumb?: string;
  /** Cached YouTube view count when Data API key is configured. */
  youtubeViewCount?: number;
  youtubeId?: string;
  vimeoId?: string;
  /**
   * Direct playable URL (mp4/webm) or Yandex/Drive public file link.
   * Preferred over YouTube so visitors never hit a sign-in wall.
   */
  videoUrl?: string;
  aspect: "horizontal" | "vertical" | "square";
  synopsis: string;
  description: string;
  challenge?: string;
  approach?: string;
  process?: string;
  tools: string[];
  relatedSlugs?: string[];
  source?: ProjectSource;
};

export type ServicePackage = {
  id: string;
  name: string;
  outcome: string;
  deliverables: string[];
  timeline: string;
  priceFrom: string;
  priceNote?: string;
};

export type Service = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  items: string[];
  packages: ServicePackage[];
};

export type BeforeAfter = {
  id: string;
  title: string;
  beforeImage: string;
  afterImage: string;
  description: string;
  isPlaceholder: boolean;
};

export type Testimonial = {
  id: string;
  name: string;
  role: string;
  quote: string;
  published: boolean;
};

export type Inquiry = {
  id: string;
  accessToken: string;
  createdAt: string;
  fullName: string;
  email: string;
  phone?: string;
  company?: string;
  country?: string;
  preferredLanguage: Locale;
  serviceType: string;
  projectDescription: string;
  budget?: string;
  deliveryDate?: string;
  referenceLinks?: string;
  preferredContact: string;
  status: "new" | "in-progress" | "closed";
  replyEta: string;
};

export type VideoComment = {
  id: string;
  projectId: string;
  name: string;
  message: string;
  createdAt: string;
};

export type EngagementStore = {
  likes: Record<string, number>;
  likedBy: Record<string, string[]>;
  /** Unique site visitors who opened the project page. */
  views: Record<string, number>;
  viewedBy: Record<string, string[]>;
  comments: VideoComment[];
};

export type EngagementSummary = {
  likes: number;
  comments: number;
  views: number;
};

export type SiteSettings = {
  siteName: string;
  personName: string;
  studioName: string;
  tagline: string;
  headlineSupporting: string;
  description: string;
  location: string;
  availableWorldwide: boolean;
  languages: Locale[];
  logoUrl: string;
  portraitUrl: string;
  socials: {
    youtube: string;
    instagram: string;
    photographySite: string;
    whatsapp: string;
    telegram: string;
    email: string;
    phone: string;
  };
  theme: {
    deepBlack: string;
    charcoal: string;
    warmWhite: string;
    mocha: string;
    champagne: string;
    softGray: string;
    adminBlue: string;
    adminRed: string;
    accent: string;
    accentSoft: string;
  };
  seo: {
    title: string;
    description: string;
    ogImage: string;
  };
  analytics: {
    gaId: string;
    metaPixelId: string;
  };
  sectionVisibility: {
    selectedWork: boolean;
    introduction: boolean;
    whatIDo: boolean;
    aiStudio: boolean;
    behindTheScenes: boolean;
    process: boolean;
    testimonials: boolean;
    finalCta: boolean;
  };
  showreelYoutubeId: string;
  /** Direct mp4/webm for hero (preferred — no YouTube login). */
  showreelVideoUrl: string;
  heroPoster: string;
  youtubeChannelId?: string;
  youtubePlaylistId?: string;
  autoSyncEnabled?: boolean;
};
