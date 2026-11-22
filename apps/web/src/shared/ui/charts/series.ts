// Chart series colours (Document 2 section 10): "series colors come from module accents, not status
// colors". Status colours (success, warning, danger, information) are reserved for status. Light and dark
// values come from the module tokens in grove-tokens.css. Colour is never the only cue: every chart has a
// legend with values and a data table alternative (ChartFrame), and two series that must be told apart
// need a label or an icon with them (Document 2 section 4.4).
export const SERIES = [
  { stroke: "stroke-module-community", fill: "fill-module-community", swatch: "bg-module-community" },
  { stroke: "stroke-module-learning", fill: "fill-module-learning", swatch: "bg-module-learning" },
  { stroke: "stroke-module-recruitment", fill: "fill-module-recruitment", swatch: "bg-module-recruitment" },
  { stroke: "stroke-module-payments", fill: "fill-module-payments", swatch: "bg-module-payments" },
  { stroke: "stroke-module-recruitment-accent", fill: "fill-module-recruitment-accent", swatch: "bg-module-recruitment-accent" },
  { stroke: "stroke-module-recruitment-deep", fill: "fill-module-recruitment-deep", swatch: "bg-module-recruitment-deep" },
] as const;

/** A neutral series for a folded "Other" group, so it never reads as a named series. */
export const SERIES_OTHER = { stroke: "stroke-text-secondary", fill: "fill-text-secondary", swatch: "bg-text-secondary" } as const;

export function seriesAt(index: number) {
  return SERIES[index % SERIES.length]!;
}
