"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useState, type FormEvent } from "react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { MealEditor, type MealDraft } from "@/components/MealEditor";
import type { BarcodeProduct } from "@/lib/barcode/openFoodFacts";
import { findBarcode } from "@/lib/client/api";
import { newId } from "@/lib/client/newId";
import { toFoodItem } from "@/lib/nutrition/math";
import { slotFrom } from "@/lib/nutrition/slots";

const DEFAULT_GRAMS = 100;

type Stage =
  | { name: "scan" }
  | { name: "looking"; code: string }
  /** The lookup did not give a product. The camera stays off until the user asks to scan again. */
  | { name: "failed"; message: string }
  | { name: "review"; draft: MealDraft };

function draftFromProduct(product: BarcodeProduct): MealDraft {
  const grams = product.servingGrams ?? DEFAULT_GRAMS;
  const name = product.brand ? `${product.name} (${product.brand})` : product.name;
  return {
    title: product.name,
    items: [
      toFoodItem(
        { name, grams, gramsLow: grams, gramsHigh: grams, per100g: product.per100g },
        "barcode",
        newId(),
      ),
    ],
  };
}

const EMPTY_DRAFT: MealDraft = { title: "Packaged food", items: [] };

const FAILURE_MESSAGES = {
  unavailable: "The product database did not answer. Try again in a moment.",
  no_nutrition: "This product is listed without nutrition values. You can enter them from the label.",
  not_found: "This barcode is not in the product database. You can enter the values from the label.",
} as const;

export default function ScanPage() {
  return (
    <Suspense>
      <ScanScreen />
    </Suspense>
  );
}

function ScanScreen() {
  const slot = slotFrom(useSearchParams());
  const [stage, setStage] = useState<Stage>({ name: "scan" });
  const [typedCode, setTypedCode] = useState("");

  const lookUp = useCallback(async (code: string) => {
    setStage({ name: "looking", code });
    try {
      const result = await findBarcode(code);
      if (result.status === "found") {
        setStage({ name: "review", draft: draftFromProduct(result.product) });
        return;
      }
      setStage({ name: "failed", message: FAILURE_MESSAGES[result.status] });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The barcode could not be looked up.";
      setStage({ name: "failed", message });
    }
  }, []);

  if (stage.name === "review") {
    return (
      <div className="stack">
        <p className="muted small">
          {stage.draft.items.length > 0
            ? "Check the amount against the pack before you save."
            : "Add the item using the values on its label."}
        </p>
        <MealEditor draft={stage.draft} initialSlot={slot} onDiscard={() => setStage({ name: "scan" })} />
      </div>
    );
  }

  const submitTyped = (event: FormEvent) => {
    event.preventDefault();
    if (typedCode.trim()) void lookUp(typedCode.trim());
  };

  return (
    <div className="stack">
      <h1>Scan a barcode</h1>
      {stage.name === "scan" ? <BarcodeScanner onDetected={lookUp} /> : null}
      {stage.name === "looking" ? (
        <p className="muted pulse" role="status">
          Looking up {stage.code}…
        </p>
      ) : null}
      {stage.name === "failed" ? (
        <div className="banner" role="alert">
          <p>{stage.message}</p>
          <div className="row">
            <button type="button" className="link" onClick={() => setStage({ name: "scan" })}>
              Scan again
            </button>
            <button type="button" className="link" onClick={() => setStage({ name: "review", draft: EMPTY_DRAFT })}>
              Enter from the label
            </button>
          </div>
        </div>
      ) : null}

      <form className="row" onSubmit={submitTyped}>
        <input
          className="grow"
          inputMode="numeric"
          placeholder="Or type the barcode number"
          aria-label="Barcode number"
          value={typedCode}
          onChange={(event) => setTypedCode(event.target.value)}
          maxLength={20}
        />
        <button type="submit" className="button" disabled={stage.name === "looking"}>
          Look up
        </button>
      </form>
      <p className="muted small">Product data comes from Open Food Facts, an open database.</p>
    </div>
  );
}
