import { describe, expect, it } from "vitest";
import { fitLabel, mismatchWarning, placementFit, preservationEnvironment, storageEnvironment } from "./placement-fit";

describe("placement fit", () => {
  it.each([
    ["Fluid-preserved", "wet"],
    ["Wet", "wet"],
    ["Frozen", "cold"],
    ["Dry shell", "dry"],
    ["Taxidermy mount", "dry"],
    ["Pinned", "dry"],
    ["Herbarium sheet", "dry"],
    ["Skeletal", "dry"],
    ["Fossilized", "dry"],
    ["Microscope slide", "dry"],
    ["Cast or replica", "dry"],
    ["Something new", null],
    ["", null],
  ])("sorts the preservation type %s into %s", (value, environment) => {
    expect(preservationEnvironment(value)).toBe(environment);
  });

  it.each([
    ["Dry storage", "dry"],
    ["Wet storage", "wet"],
    ["Cold storage", "cold"],
    ["Display", null],
    ["General", null],
  ])("sorts the storage type %s into %s", (value, environment) => {
    expect(storageEnvironment(value)).toBe(environment);
  });

  it("matches, warns, or stays quiet when either side can't be classified", () => {
    expect(placementFit("Fluid-preserved", "Wet storage")).toBe("match");
    expect(placementFit("Fluid-preserved", "Dry storage")).toBe("mismatch");
    expect(placementFit("Fluid-preserved", "Display")).toBe("neutral");
    expect(placementFit(null, "Dry storage")).toBe("neutral");
  });

  it("explains a mismatch and labels a match", () => {
    expect(mismatchWarning("Fluid-preserved", "Dry storage")).toBe(
      "This is dry storage, but the specimen is fluid-preserved, which usually needs wet (fluid) storage. You can still place it here.",
    );
    expect(mismatchWarning("Dry shell", "Dry storage")).toBeNull();
    expect(fitLabel("Taxidermy mount")).toBe("Matches dry storage");
    expect(fitLabel(undefined)).toBeNull();
  });
});
