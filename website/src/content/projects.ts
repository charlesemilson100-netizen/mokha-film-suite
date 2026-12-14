import type { Project } from "@/lib/types";

/**
 * Seed portfolio — known / public work only.
 * Cover images are cinematic Unsplash placeholders (not Charles’s frames).
 */
export const projects: Project[] = [
  {
    id: "tet-kafou",
    slug: "tet-kafou",
    title: "Tèt Kafou",
    category: "films",
    year: 2025,
    role: "Director / Writer",
    status: "published",
    featured: true,
    sortOrder: 1,
    coverImage:
      "https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    youtubeId: "f7GFt0RNqNY",
    aspect: "horizontal",
    synopsis:
      "A Haitian Creole short film exploring trust, danger, and choices at the crossroads — published in parts on the Mokha Film YouTube channel.",
    description:
      "Tèt Kafou is a narrative short released in public parts and a trailer on YouTube. The story follows charged encounters and shifting loyalties in a tense, street-level drama.",
    challenge:
      "Tell a tightly paced Haitian Creole story with limited resources while keeping cinematic presence for online release.",
    approach:
      "Break the short into public parts and a trailer so audiences can follow the arc as episodes land on YouTube.",
    process:
      "Write and direct → shoot / assemble → cut parts and trailer → publish on Mokha Film.",
    tools: ["Cinema camera", "DaVinci Resolve", "YouTube"],
    relatedSlugs: ["passage", "bwakale"],
  },
  {
    id: "mediascope",
    slug: "mediascope",
    title: "Mediascope",
    category: "commercials",
    year: 2024,
    role: "Director / Creative",
    client: "Mediascope",
    status: "published",
    featured: true,
    sortOrder: 2,
    coverImage:
      "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    aspect: "horizontal",
    synopsis:
      "Commercial / branded visual work produced for Mediascope. Public embed details to be added when the preferred cut is confirmed.",
    description:
      "A commissioned commercial piece for Mediascope. Exact deliverable links and credits stay incomplete in this seed until Charles attaches the preferred public cut in admin.",
    challenge:
      "Deliver clear brand storytelling without inventing campaign claims or awards in the public portfolio seed.",
    approach:
      "Keep the case study factual: client, role, and category — expand creative write-up from the real brief later.",
    process: "Brief → concept → production → delivery.",
    tools: ["Cinema camera", "Lighting", "DaVinci Resolve"],
  },
  {
    id: "altai-real-estate",
    slug: "altai-real-estate",
    title: "Altai Real Estate",
    category: "real-estate",
    year: 2025,
    role: "Director / Concept",
    status: "concept",
    featured: false,
    sortOrder: 3,
    coverImage:
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    aspect: "horizontal",
    synopsis:
      "Concept treatment for a cinematic real-estate film set against the Altai landscape — mood, location language, and luxury pacing.",
    description:
      "An early-stage real-estate concept exploring how architecture and landscape can be filmed with feature-film restraint. Marked concept — not a finished client campaign.",
    challenge:
      "Sell place and atmosphere first, without turning the piece into a generic property walkthrough.",
    approach:
      "Lead with landscape and light, then reveal space as lived-in frames rather than inventory shots.",
    process: "Location moodboards → shot language → concept cut / stills.",
    tools: ["Storyboard", "Location scout notes", "Color stills"],
  },
  {
    id: "ai-cinematic-productions",
    slug: "ai-cinematic-productions",
    title: "AI Cinematic Productions",
    category: "ai-productions",
    year: 2025,
    role: "Director / Prompt Director",
    status: "experimental",
    featured: true,
    sortOrder: 4,
    coverImage:
      "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    aspect: "horizontal",
    synopsis:
      "A body of AI-assisted cinematic shorts and experiments directed by Charles Emilson under MOKHA FILM — including work showcased on mokhafilm.ru.",
    description:
      "AI is treated as a production tool, not the author. This entry groups experimental cinematic pieces built with generative image/video workflows and traditional directing craft.",
    challenge:
      "Keep AI imagery coherent, story-led, and directed — not a collage of disconnected generations.",
    approach:
      "Direct with locked character/world references, then generate, select, and cut like a film set.",
    process:
      "World bible → prompts / refs → generate → select → edit → grade → publish.",
    tools: ["AI image/video tools", "Prompt builder", "DaVinci Resolve"],
    relatedSlugs: ["l-inspecteur", "bwakale", "passage"],
  },
  {
    id: "personal-brand-transformations",
    slug: "personal-brand-transformations",
    title: "Personal Brand Transformations",
    category: "photography",
    year: 2024,
    role: "Photographer / Creative Director",
    status: "personal",
    featured: false,
    sortOrder: 5,
    coverImage:
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    aspect: "vertical",
    synopsis:
      "Portrait and brand-image sessions focused on personal presence — lighting, wardrobe direction, and stills that feel cinematic.",
    description:
      "Personal brand photography work and transformations. Specific client names are omitted in this seed unless publicly confirmed for the portfolio.",
    challenge:
      "Move personal brand imagery from casual snapshots to directed, film-aware stills.",
    approach:
      "Treat each session like a micro production: light, lens language, and a clear character for the subject.",
    process: "Moodboard → studio/location → directed shoot → select → retouch.",
    tools: ["Studio lighting", "Prime lenses", "Retouch workflow"],
  },
  {
    id: "l-inspecteur",
    slug: "l-inspecteur",
    title: "L’Inspecteur",
    category: "ai-productions",
    year: 2025,
    role: "Director / Writer",
    status: "published",
    featured: true,
    sortOrder: 6,
    coverImage:
      "https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    youtubeId: "kWajGTwlW80",
    aspect: "horizontal",
    synopsis:
      "AI short by Charles Emilson about a fictional Astrakhan overrun by zombies in 2057 — listed on mokhafilm.ru as L’Inspecteur / Astrakhan.",
    description:
      "A speculative Astrakhan zombie short directed with AI production tools. Publicly presented on mokhafilm.ru and on the Mokha Film YouTube channel as L’Inspecteur Charles.",
    challenge:
      "Ground a futuristic zombie premise in a real city identity without losing suspense.",
    approach:
      "Use Astrakhan as a character: streets, atmosphere, and a lone inspector’s point of view.",
    process: "Story → AI generation pipeline → cut → publish on mokhafilm.ru / YouTube.",
    tools: ["AI video tools", "Editing suite", "Sound design"],
    relatedSlugs: ["ai-cinematic-productions", "bwakale"],
  },
  {
    id: "passage",
    slug: "passage",
    title: "Passage",
    category: "films",
    year: 2025,
    role: "Director",
    status: "published",
    featured: true,
    sortOrder: 7,
    coverImage:
      "https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    youtubeId: "cXqIErOg50c",
    aspect: "horizontal",
    synopsis:
      "A short by Charles Emilson about a Port-au-Prince taxi driver who accidentally enters a gang-controlled ghetto and must escape — trailer published on YouTube.",
    description:
      "Passage is a Haitian short-film concept/trailer: a taxi driver crosses into the wrong territory and has minutes to get out. Presented publicly on mokhafilm.ru and YouTube.",
    challenge:
      "Build escalating dread in a short runtime while staying rooted in Port-au-Prince street reality.",
    approach:
      "Keep the camera with the driver — urgency, wrong turns, and the rules of the block.",
    process: "Script → AI-assisted / directed visuals → trailer cut → public release.",
    tools: ["AI production tools", "Editing suite"],
    relatedSlugs: ["tet-kafou", "bwakale"],
  },
  {
    id: "bwakale",
    slug: "bwakale",
    title: "Bwakale",
    category: "ai-productions",
    year: 2025,
    role: "Director",
    status: "published",
    featured: true,
    sortOrder: 8,
    coverImage:
      "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1600&q=80", // PLACEHOLDER — Unsplash cinematic still
    youtubeId: "OneOPz2Q4hc",
    aspect: "horizontal",
    synopsis:
      "Full AI-generated Haitian short: an old man exhausted by war and hunted by his enemies — intense action and suspense, listed on mokhafilm.ru as BWAKALE.",
    description:
      "Bwakale (BWA KALE) is a fully AI-generated action short directed by Charles Emilson, putting an aging Haitian protagonist on the run. Publicly listed on mokhafilm.ru and YouTube.",
    challenge:
      "Sustain action clarity and emotional stakes inside a fully generative pipeline.",
    approach:
      "Lock character continuity first, then stage pursuit set pieces with suspense-first cutting.",
    process: "Character sheet → generative shots → action assembly → grade / sound → release.",
    tools: ["AI video tools", "Editing suite", "Sound design"],
    relatedSlugs: ["passage", "l-inspecteur", "ai-cinematic-productions"],
  },
];
