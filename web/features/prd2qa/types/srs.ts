import type { I18nText } from "./content";

/** One rule row (`| FR-3.1-001 | 문장 | 출처 |`, `| NF-UI-01 | … |`) in both languages. */
export type SrsRequirement = {
  id: string;
  /** Page path under docs/srs without the extension (03-functional-specs/product-list). */
  page: string;
  text: I18nText;
};

/** One example row (`| E4 | FR-3.1-007 | 상황 | 동작 | 결과 |`) in both languages. */
export type SrsExample = {
  id: string;
  page: string;
  /** The requirements the example illustrates; a row may name several. */
  refs: string[];
  situation: I18nText;
  action: I18nText;
  result: I18nText;
};

export type SrsIndex = {
  requirements: Record<string, SrsRequirement>;
  /** Keyed by `<page>#<example id>`. */
  examples: Record<string, SrsExample>;
};
