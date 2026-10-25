import { describe, expect, test } from "vitest";
import { slugify } from "@/lib/slug";

describe("slugify", () => {
  test("lowercases and joins words with hyphens", () => {
    expect(slugify("Jane Smith")).toBe("jane-smith");
  });

  test("strips accents", () => {
    expect(slugify("José Peña")).toBe("jose-pena");
  });

  test("collapses punctuation and repeated separators", () => {
    expect(slugify("  Sgt.  O'Brien -- III ")).toBe("sgt-o-brien-iii");
  });

  test("trims leading and trailing hyphens", () => {
    expect(slugify("---abc---")).toBe("abc");
  });

  test("keeps digits", () => {
    expect(slugify("Team 7")).toBe("team-7");
  });

  test("caps the length at 40 without ending on a hyphen", () => {
    const slug = slugify("a".repeat(39) + " b" + "c".repeat(20));
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });

  test("returns an empty string when nothing usable remains", () => {
    expect(slugify("!!! ???")).toBe("");
    expect(slugify("山田")).toBe("");
  });
});
