import type { Block, Page } from "@/lib/types";

export type ThemeProps = {
  page: Page;
  blocks: Block[];
};

export type ThemeId = "storybook" | "comic" | "scrapbook";

export type Theme = {
  id: ThemeId;
  name: string;
  description: string;
  Renderer: React.ComponentType<ThemeProps>;
};
