import { describe, expect, it } from "vitest";
import { applyTaxonSuggestion, taxonPath, taxonSuggestionsSchema, type TaxonSuggestion } from "./suggestions";

const EAGLE: TaxonSuggestion = {
  commonName: "Philippine eagle",
  scientificName: "Pithecophaga jefferyi",
  kingdom: "Animalia",
  phylum: "Chordata",
  class: "Aves",
  orderName: "Accipitriformes",
  family: "Accipitridae",
  genus: "Pithecophaga",
  species: "jefferyi",
  ecologicalRole: null,
  conservationStatus: "Critically Endangered",
  recordCount: 3,
};

function blankValues() {
  return {
    commonName: "eagle",
    scientificName: "",
    kingdom: "",
    phylum: "",
    class: "",
    orderName: "",
    family: "",
    genus: "",
    species: "",
    ecologicalRole: "",
    conservationStatus: "",
    collector: "J. Dela Cruz",
  };
}

describe("applyTaxonSuggestion", () => {
  it("fills both names and every blank taxonomy field, leaving other fields alone", () => {
    const { values, filled, kept } = applyTaxonSuggestion(blankValues(), EAGLE);

    expect(values).toMatchObject({
      commonName: "Philippine eagle",
      scientificName: "Pithecophaga jefferyi",
      kingdom: "Animalia",
      orderName: "Accipitriformes",
      species: "jefferyi",
      ecologicalRole: "",
      conservationStatus: "Critically Endangered",
      collector: "J. Dela Cruz",
    });
    expect(filled).toEqual([
      "Kingdom",
      "Phylum",
      "Class",
      "Order",
      "Family",
      "Genus",
      "Species",
      "Conservation status",
    ]);
    expect(kept).toEqual([]);
  });

  it("never overwrites a value the curator entered, and reports it as kept", () => {
    const { values, filled, kept } = applyTaxonSuggestion(
      { ...blankValues(), family: "Falconidae", kingdom: "animalia" },
      EAGLE,
    );

    expect(values.family).toBe("Falconidae");
    expect(values.kingdom).toBe("animalia");
    expect(kept).toEqual(["Family"]);
    expect(filled).not.toContain("Kingdom");
  });

  it("shows the ranks a curator recognises a species by", () => {
    expect(taxonPath(EAGLE)).toBe("Aves › Accipitriformes › Accipitridae");
    expect(taxonPath({ ...EAGLE, class: null, orderName: null, family: "Accipitridae" })).toBe("Accipitridae");
  });

  it("accepts the backend's suggestion list and rejects a malformed one", () => {
    expect(taxonSuggestionsSchema.safeParse([EAGLE]).success).toBe(true);
    expect(taxonSuggestionsSchema.safeParse([{ ...EAGLE, recordCount: "3" }]).success).toBe(false);
  });
});
