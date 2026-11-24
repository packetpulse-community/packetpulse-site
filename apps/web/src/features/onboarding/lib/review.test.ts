import { describe, expect, it } from "vitest";
import { maskPhone } from "./review";

describe("review masking (Document 2 section 11.3: masked by default)", () => {
  it("shows only the last 4 digits of a phone number", () => {
    expect(maskPhone("98765 43210")).toBe("•••••• 3210");
    expect(maskPhone("+91 98765-43210")).toBe("•••••• 3210");
    expect(maskPhone("12")).toBe("••••");
  });
});
