"use client";

import { useEffect, useRef, useState } from "react";

/** Minimal typing for the browser's Barcode Detection API, which TypeScript does not ship. */
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorConstructor {
  new (options: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

/** Retail barcode formats that are plain 8 to 14 digit numbers. */
const WANTED_FORMATS = ["ean_13", "ean_8", "upc_a", "itf"];
const SCAN_INTERVAL_MS = 300;

/** Builds a detector for the formats this device supports, or null when it supports none. */
async function createDetector(): Promise<BarcodeDetectorLike | null> {
  const Detector = (globalThis as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  if (!Detector || !navigator.mediaDevices?.getUserMedia) return null;
  try {
    const supported = await Detector.getSupportedFormats();
    const formats = WANTED_FORMATS.filter((format) => supported.includes(format));
    return formats.length > 0 ? new Detector({ formats }) : null;
  } catch {
    return null;
  }
}

type ScannerState = "starting" | "scanning" | "unsupported" | "blocked";

/** Live camera view that reports the first barcode it reads, then stops the camera. */
export function BarcodeScanner({ onDetected }: { onDetected: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onDetectedRef = useRef(onDetected);
  const [state, setState] = useState<ScannerState>("starting");

  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const stop = () => {
      stopped = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };

    const start = async () => {
      const detector = await createDetector();
      if (stopped) return;
      if (!detector) {
        setState("unsupported");
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        const video = videoRef.current;
        if (stopped || !video) {
          stop();
          return;
        }
        video.srcObject = stream;
        await video.play();
      } catch {
        stop();
        setState("blocked");
        return;
      }

      setState("scanning");
      timer = setInterval(async () => {
        const video = videoRef.current;
        if (stopped || !video || video.readyState < 2) return;
        try {
          const [first] = await detector.detect(video);
          if (first?.rawValue && !stopped) {
            stop();
            onDetectedRef.current(first.rawValue);
          }
        } catch {
          // A frame that cannot be read is expected; the next one is tried.
        }
      }, SCAN_INTERVAL_MS);
    };

    void start();
    return stop;
  }, []);

  if (state === "unsupported") {
    return <p className="muted">This browser cannot scan barcodes. Type the number below.</p>;
  }
  if (state === "blocked") {
    return <p className="muted">The camera is not available. Allow it, or type the number below.</p>;
  }
  return (
    <div className="scanner">
      <video ref={videoRef} playsInline muted aria-label="Camera view for scanning a barcode" />
      <div className="scanner-guide" aria-hidden="true" />
    </div>
  );
}
