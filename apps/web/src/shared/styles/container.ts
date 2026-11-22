// Document 2 section 7 (page container): "Content up to 1160 px (1320 px at 1536 px and up); padding 16,
// 24, then 32 to 40 px at 1280 px and up". Breakpoints are DEC-008: 640, 768, 1024, 1280, 1536.
// Padding is 16 px, 24 px from 768 px, 32 px from 1280 px and 40 px from 1536 px. The max width is the
// content width plus both paddings, because the container is border-box.
export const CONTAINER = {
  contentMax: 1160,
  contentMaxWide: 1320,
  padding: { base: 16, md: 24, xl: 32, "2xl": 40 },
  breakpoints: { md: 768, xl: 1280, "2xl": 1536 },
} as const;

const { contentMax, contentMaxWide, padding, breakpoints } = CONTAINER;

export const containerCss = {
  ".container": {
    width: "100%",
    marginLeft: "auto",
    marginRight: "auto",
    paddingLeft: `${padding.base}px`,
    paddingRight: `${padding.base}px`,
    maxWidth: `${contentMax + padding.base * 2}px`,
    [`@media (min-width: ${breakpoints.md}px)`]: {
      paddingLeft: `${padding.md}px`,
      paddingRight: `${padding.md}px`,
      maxWidth: `${contentMax + padding.md * 2}px`,
    },
    [`@media (min-width: ${breakpoints.xl}px)`]: {
      paddingLeft: `${padding.xl}px`,
      paddingRight: `${padding.xl}px`,
      maxWidth: `${contentMax + padding.xl * 2}px`,
    },
    [`@media (min-width: ${breakpoints["2xl"]}px)`]: {
      paddingLeft: `${padding["2xl"]}px`,
      paddingRight: `${padding["2xl"]}px`,
      maxWidth: `${contentMaxWide + padding["2xl"] * 2}px`,
    },
  },
} as const;
