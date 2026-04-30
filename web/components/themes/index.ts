import type { Theme, ThemeId } from "./types";
import { Storybook } from "./Storybook";
import { ComicBook } from "./ComicBook";
import { Scrapbook } from "./Scrapbook";

export const THEMES: Record<ThemeId, Theme> = {
  storybook: { id: "storybook", name: "Storybook", description: "Cosy book with soft shadows", Renderer: Storybook },
  comic: { id: "comic", name: "Comic Book", description: "Bold panels and halftone", Renderer: ComicBook },
  scrapbook: { id: "scrapbook", name: "Scrapbook", description: "Crafty paper with washi tape", Renderer: Scrapbook },
};

export function resolveTheme(id: string | null | undefined): Theme {
  if (id && id in THEMES) return THEMES[id as ThemeId];
  return THEMES.storybook;
}

export type { Theme, ThemeId, ThemeProps } from "./types";
