import type { Locale } from "@/lib/types";

export const locales: Locale[] = ["en", "ru", "fr", "ht"];
export const defaultLocale: Locale = "en";

export const localeLabels: Record<Locale, string> = {
  en: "English",
  ru: "Русский",
  fr: "Français",
  ht: "Kreyòl",
};

type Dict = Record<string, string>;

const en: Dict = {
  nav_home: "Home",
  nav_about: "About",
  nav_portfolio: "Portfolio",
  nav_services: "Services",
  nav_ai: "AI Studio",
  nav_photo: "Photography",
  nav_contact: "Contact",
  cta_work: "Let's Work Together",
  watch_showreel: "Watch Showreel",
  watch_with_sound: "Watch with sound",
  explore_work: "Explore My Work",
  start_project: "Start a Project",
  based_in: "Based in Russia · Available Worldwide",
  selected_work: "Selected Work",
  what_i_do: "What I Do",
  ai_studio: "AI Creative Studio",
  ai_headline: "Imagine Beyond Production Limits.",
  behind_scenes: "Behind the Scenes",
  process: "Creative Process",
  testimonials: "Testimonials",
  final_cta_title: "Have an idea?",
  final_cta_sub: "Let's make it cinematic.",
  view_project: "View Project",
  watch: "Watch",
  details: "Details",
  read: "Read",
  all_projects: "All Projects",
  contact_title: "Start a Project",
  contact_sub: "Tell me about your idea. I'll reply with next steps.",
  send_inquiry: "Send Inquiry",
  placeholder_note: "Temporary media placeholder — replace in admin.",
};

const ru: Dict = {
  ...en,
  nav_home: "Главная",
  nav_about: "Обо мне",
  nav_portfolio: "Портфолио",
  nav_services: "Услуги",
  nav_ai: "AI Студия",
  nav_photo: "Фотография",
  nav_contact: "Контакты",
  cta_work: "Давайте работать",
  watch_showreel: "Смотреть шоурил",
  explore_work: "Смотреть работы",
  start_project: "Начать проект",
  based_in: "Астрахань, Россия · Работаю по всему миру",
  selected_work: "Избранные работы",
  what_i_do: "Чем я занимаюсь",
  ai_studio: "AI Креативная студия",
  ai_headline: "За пределами обычного продакшена.",
  behind_scenes: "За кадром",
  process: "Креативный процесс",
  final_cta_title: "Есть идея?",
  final_cta_sub: "Давайте сделаем её кинематографичной.",
  view_project: "Смотреть проект",
  watch: "Смотреть",
  details: "Подробнее",
  contact_title: "Начать проект",
  contact_sub: "Расскажите о своей идее — я отвечу со следующими шагами.",
  send_inquiry: "Отправить заявку",
};

const fr: Dict = {
  ...en,
  nav_home: "Accueil",
  nav_about: "À propos",
  nav_portfolio: "Portfolio",
  nav_services: "Services",
  nav_ai: "Studio IA",
  nav_photo: "Photographie",
  nav_contact: "Contact",
  cta_work: "Travaillons ensemble",
  watch_showreel: "Voir le showreel",
  explore_work: "Explorer mon travail",
  start_project: "Démarrer un projet",
  based_in: "Basé en Russie · Disponible partout",
  selected_work: "Travaux sélectionnés",
  what_i_do: "Ce que je fais",
  ai_studio: "Studio créatif IA",
  ai_headline: "Imaginer au-delà des limites de production.",
  behind_scenes: "Coulisses",
  process: "Processus créatif",
  final_cta_title: "Vous avez une idée ?",
  final_cta_sub: "Rendons-la cinématographique.",
  view_project: "Voir le projet",
  watch: "Regarder",
  details: "Détails",
  contact_title: "Démarrer un projet",
  contact_sub: "Parlez-moi de votre idée. Je répondrai avec la suite.",
  send_inquiry: "Envoyer la demande",
};

const ht: Dict = {
  ...en,
  nav_home: "Akey",
  nav_about: "Sou mwen",
  nav_portfolio: "Pòtfolyo",
  nav_services: "Sèvis",
  nav_ai: "Estidyo IA",
  nav_photo: "Fotografi",
  nav_contact: "Kontak",
  cta_work: "Ann travay ansanm",
  watch_showreel: "Gade showreel",
  explore_work: "Eksplore travay mwen",
  start_project: "Kòmanse yon pwojè",
  based_in: "Astrakhan, Larisi · Disponib nan lemonn",
  selected_work: "Travay chwazi",
  what_i_do: "Sa mwen fè",
  ai_studio: "Estidyo kreyatif IA",
  ai_headline: "Imajine pi lwen pase limit pwodiksyon.",
  behind_scenes: "Dèyè sèn",
  process: "Pwosesis kreyatif",
  final_cta_title: "Ou gen yon lide?",
  final_cta_sub: "Ann fè l sinematik.",
  view_project: "Gade pwojè",
  watch: "Gade",
  details: "Detay",
  contact_title: "Kòmanse yon pwojè",
  contact_sub: "Pale m de lide ou. M ap reponn ak pwochen etap yo.",
  send_inquiry: "Voye demann",
};

const dictionaries: Record<Locale, Dict> = { en, ru, fr, ht };

export function isLocale(value: string): value is Locale {
  return locales.includes(value as Locale);
}

export function t(locale: Locale, key: string): string {
  return dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
}
