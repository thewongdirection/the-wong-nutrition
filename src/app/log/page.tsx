"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { MealEditor, type MealDraft } from "@/components/MealEditor";
import { estimatePhoto } from "@/lib/client/api";
import { newId } from "@/lib/client/newId";
import { prepareImage } from "@/lib/image/resize";
import { toFoodItem } from "@/lib/nutrition/math";

type Stage =
  | { name: "pick" }
  | { name: "analysing"; previewUrl: string }
  | { name: "review"; previewUrl: string; draft: MealDraft; notes: string; demo: boolean };

export default function LogPage() {
  const [stage, setStage] = useState<Stage>({ name: "pick" });
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  const analyse = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const image = await prepareImage(file);
      setStage({ name: "analysing", previewUrl: image.previewUrl });
      const estimate = await estimatePhoto(image, note);
      setStage({
        name: "review",
        previewUrl: image.previewUrl,
        notes: estimate.notes,
        demo: estimate.demo,
        draft: {
          title: estimate.title || "Meal",
          items: estimate.items.map((item) => toFoodItem(item, "photo", newId())),
          note,
        },
      });
    } catch (caught) {
      setStage({ name: "pick" });
      setError(caught instanceof Error ? caught.message : "The photo could not be analysed.");
    }
  };

  if (stage.name === "review") {
    return (
      <div className="stack">
        <img className="photo" src={stage.previewUrl} alt="The meal you photographed" />
        {stage.demo ? <p className="banner">Sample estimate. The server has no model key yet.</p> : null}
        {stage.notes && !stage.demo ? <p className="muted small">{stage.notes}</p> : null}
        <MealEditor draft={stage.draft} onDiscard={() => setStage({ name: "pick" })} />
      </div>
    );
  }

  if (stage.name === "analysing") {
    return (
      <div className="stack">
        <img className="photo dim" src={stage.previewUrl} alt="The meal you photographed" />
        <p className="muted pulse" role="status">
          Estimating your meal…
        </p>
      </div>
    );
  }

  return (
    <div className="stack">
      <h1>Log a meal</h1>
      <p className="muted">Take one photo of everything you are about to eat.</p>
      {error ? (
        <p className="banner error" role="alert">
          {error}
        </p>
      ) : null}

      <label className="field">
        <span>Note (optional)</span>
        <input
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Shared with one person, no skin, half the rice"
          maxLength={300}
        />
      </label>

      <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={analyse} />
      <input ref={galleryInput} type="file" accept="image/*" hidden onChange={analyse} />
      <button type="button" className="button large" onClick={() => cameraInput.current?.click()}>
        Take a photo
      </button>
      <button type="button" className="button ghost" onClick={() => galleryInput.current?.click()}>
        Choose from gallery
      </button>
    </div>
  );
}
