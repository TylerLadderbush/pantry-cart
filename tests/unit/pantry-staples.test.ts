import { describe, expect, it } from "vitest";
import { isPantryStaple } from "../../lib/pantry-staples";

describe("isPantryStaple", () => {
  it("matches a staple on its own", () => {
    expect(isPantryStaple("Salt")).toBe(true);
    expect(isPantryStaple("water")).toBe(true);
  });

  it("matches a staple as part of a longer ingredient name", () => {
    expect(isPantryStaple("Olive oil")).toBe(true);
    expect(isPantryStaple("Unsalted butter")).toBe(true);
    expect(isPantryStaple("Black pepper")).toBe(true);
  });

  it("does not match a word that merely contains a staple as a substring", () => {
    expect(isPantryStaple("Boiled egg")).toBe(false);
    expect(isPantryStaple("Buttermilk")).toBe(false);
  });

  it("does not match an unrelated ingredient", () => {
    expect(isPantryStaple("Chicken breast")).toBe(false);
    expect(isPantryStaple("Rice")).toBe(false);
  });
});
