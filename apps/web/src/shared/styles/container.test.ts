import { describe, expect, it } from "vitest";
import tailwindConfig from "../../../tailwind.config";
import { CONTAINER, containerCss } from "./container";

describe("page container (Doc 2 section 7, G8)", () => {
  const c = containerCss[".container"] as Record<string, unknown>;
  const at = (px: number) => c[`@media (min-width: ${px}px)`] as Record<string, string>;

  it("keeps content to 1160 px, 1320 px from 1536 px", () => {
    expect(CONTAINER.contentMax).toBe(1160);
    expect(CONTAINER.contentMaxWide).toBe(1320);
    // max-width is content plus both paddings (border-box).
    expect(c.maxWidth).toBe("1192px");
    expect(at(768).maxWidth).toBe("1208px");
    expect(at(1280).maxWidth).toBe("1224px");
    expect(at(1536).maxWidth).toBe("1400px");
  });

  it("pads 16, 24, then 32 at 1280 and 40 at 1536", () => {
    expect(c.paddingLeft).toBe("16px");
    expect(at(768).paddingLeft).toBe("24px");
    expect(at(1280).paddingLeft).toBe("32px");
    expect(at(1536).paddingLeft).toBe("40px");
  });

  it("replaces the Tailwind core container (no 2rem padding or 1400 px at 2xl)", () => {
    expect(tailwindConfig.corePlugins).toMatchObject({ container: false });
    expect(tailwindConfig.theme?.container).toBeUndefined();
  });
});
