import { useEffect, useRef, useState } from "react";

// Camera scanner for QR codes and barcodes (UC5), built on html5-qrcode.
// The library is loaded only when the scanner opens (dynamic import), so the other screens stay small.
//
// Props:
//   onScan(text)  called once with the decoded text; the camera is stopped before it is called
//   onClose()     called when the user presses "Close camera"
//
// Fallbacks (UC5 alternative flows): if the camera is denied, missing or fails, this component shows a
// message and the parent keeps the manual barcode field and the product list working.

const MESSAGES = {
  denied:
    "Camera access was denied. To allow it, open the site settings of this page (the icon next to the address) " +
    "and set Camera to Allow, then press Scan with camera again. Until then, choose the product from the list or type the barcode.",
  nocamera: "No camera was found on this device. Choose the product from the list or type the barcode.",
  insecure: "The camera needs a secure page (HTTPS or localhost). Choose the product from the list or type the barcode.",
  error: "The camera could not be started. Choose the product from the list or type the barcode.",
};

function classify(err) {
  const text = `${err?.name ?? ""} ${err?.message ?? ""} ${String(err)}`;
  if (/NotAllowed|Permission|denied|SecurityError/i.test(text)) return "denied";
  if (/NotFound|DevicesNotFound|no camera|Requested device not found|OverconstrainedError/i.test(text)) return "nocamera";
  return "error";
}

let counter = 0;

export default function BarcodeScanner({ onScan, onClose }) {
  const hostRef = useRef(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [state, setState] = useState("starting"); // starting | scanning | denied | nocamera | insecure | error

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("insecure");
      return undefined;
    }

    // React.StrictMode mounts effects twice in development. Each run gets its own element and
    // its own scanner, and every run cleans up fully, so two cameras never fight over one element.
    let cancelled = false;
    let handled = false;
    let scanner = null;
    let running = false;
    const box = document.createElement("div");
    box.id = `barcode-scanner-${++counter}`;
    hostRef.current.appendChild(box);

    const shutdown = async () => {
      if (scanner) {
        try {
          if (running) await scanner.stop();
        } catch {
          /* already stopped */
        }
        running = false;
        try {
          scanner.clear();
        } catch {
          /* nothing to clear */
        }
        scanner = null;
      }
    };

    (async () => {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import("html5-qrcode");
        if (cancelled) return;
        scanner = new Html5Qrcode(box.id, {
          verbose: false,
          formatsToSupport: [F.QR_CODE, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39],
        });
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 250, height: 250 } },
          (text) => {
            if (handled || cancelled) return;
            handled = true;
            shutdown().then(() => {
              if (!cancelled) onScanRef.current(text.trim());
            });
          },
          () => {} // "no code in this frame" is normal, ignore it
        );
        running = true;
        if (cancelled) {
          await shutdown();
          return;
        }
        setState("scanning");
      } catch (err) {
        if (cancelled) return;
        await shutdown();
        setState(classify(err));
      }
    })();

    return () => {
      cancelled = true;
      shutdown().finally(() => box.remove());
    };
  }, []);

  const failed = MESSAGES[state];

  return (
    <div className="scanner" role="region" aria-label="Camera scanner">
      <div ref={hostRef} className="scanner-view" hidden={!!failed} />
      {state === "starting" && <p className="hint" role="status">Starting the camera… allow camera access if your browser asks.</p>}
      {state === "scanning" && <p className="hint" role="status">Point the camera at the QR code or barcode.</p>}
      {failed && (
        <p className="alert scanner-msg" role="alert">
          {failed}
        </p>
      )}
      <button type="button" className="btn btn-sm" onClick={onClose}>
        Close camera
      </button>
    </div>
  );
}
