export type TitleStyle = {
  color?: string;
  font?: string;
  size?: number;
  wobble?: boolean;
};

export type Page = {
  id: string;
  slug: string;
  title: string;
  title_style: TitleStyle;
  background_color: string;
  theme_override: string | null;
  position: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Block = {
  id: string;
  page_id: string;
  type: "text" | "image" | "video" | "audio" | "wyr";
  position: number;
  payload: Record<string, unknown>;
  media_id: string | null;
  created_at: string;
  updated_at: string;
  vote_counts?: { a: number; b: number };
  media_url?: string;
  media_urls?: { a?: string; b?: string };
};

export type PageWithBlocks = Page & {
  blocks: Block[];
  prev_slug: string | null;
  next_slug: string | null;
};

export type SiteSettings = {
  theme: string;
  site_title: string;
  updated_at: string;
};

export type PublicSettings = {
  theme: string;
  site_title: string;
};
