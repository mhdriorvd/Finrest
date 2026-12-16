"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon, FlashIcon, ImageIcon, RefreshIcon } from "@/src/components/ui/Icons";
import { IMAGE_TYPES } from "@/src/lib/scan/image";
import { frameInVideo } from "./cameraFrame";
import { FrameCorners, ScanSweep } from "./ScanStage";

type Facing = "environment" | "user";

/** `torch` is missing from the DOM types: only some Android browsers have it. */
type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean };
type TorchConstraint = MediaTrackConstraintSet & { torch: boolean };

export function CameraCapture({
  onPhoto,
  onClose,
}: {
  /** Receives a captured photo, or an image picked from the gallery. */
  onPhoto: (photo: Blob) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<"starting" | "ready" | "failed">("starting");
  const [facing, setFacing] = useState<Facing>("environment");
  const [hidden, setHidden] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [canSwitch, setCanSwitch] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (hidden) return;
    let cancelled = false;
    setStatus("starting");
    setTorchOn(false);
    setHasTorch(false);

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing, width: { ideal: 2560 }, height: { ideal: 1440 } },
        });
        // Closed while the permission question was open: the camera must not stay on.
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        // Another app can take the camera away at any time.
        track.addEventListener("ended", () => {
          if (streamRef.current === stream) setStatus("failed");
        });
        const capabilities = track.getCapabilities?.() as TorchCapabilities | undefined;
        setHasTorch(Boolean(capabilities?.torch));
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (cancelled) return;
        setCanSwitch(devices.filter((device) => device.kind === "videoinput").length > 1);
        setStatus("ready");
      } catch {
        if (cancelled) return;
        stopCamera();
        setStatus("failed");
      }
    }
    void start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [facing, hidden, stopCamera]);

  function capture() {
    const video = videoRef.current;
    const frame = frameRef.current;
    if (!video || !frame || !video.videoWidth) return;
    const area = frameInVideo(frame.getBoundingClientRect(), video.getBoundingClientRect(), {
      width: video.videoWidth,
      height: video.videoHeight,
    });
    const canvas = document.createElement("canvas");
    canvas.width = area.width;
    canvas.height = area.height;
    canvas
      .getContext("2d")
      ?.drawImage(video, area.x, area.y, area.width, area.height, 0, 0, area.width, area.height);
    video.pause();
    stopCamera();
    canvas.toBlob((blob) => (blob ? onPhoto(blob) : setStatus("failed")), "image/jpeg", 0.95);
  }

  async function toggleTorch() {
    const next = !torchOn;
    try {
      await streamRef.current
        ?.getVideoTracks()[0]
        .applyConstraints({ advanced: [{ torch: next } as TorchConstraint] });
      setTorchOn(next);
    } catch {
      setHasTorch(false);
    }
  }

  const openGallery = () => inputRef.current?.click();

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan a receipt"
      className="fixed inset-0 z-[80] flex flex-col overflow-hidden text-white"
      style={{
        backgroundColor: "#020B18",
        paddingTop: "env(safe-area-inset-top)",
        paddingBottom: "env(safe-area-inset-bottom)",
      }}
    >
      {status !== "failed" && (
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Camera preview"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      <div className="relative flex items-center justify-between px-4 py-3">
        <CameraButton label="Close camera" onClick={onClose}>
          <CloseIcon size={18} />
        </CameraButton>
        {hasTorch && status === "ready" && (
          <CameraButton
            label={torchOn ? "Turn off flash" : "Turn on flash"}
            pressed={torchOn}
            onClick={toggleTorch}
          >
            <FlashIcon size={20} />
          </CameraButton>
        )}
      </div>

      {status === "failed" ? (
        <div className="relative flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
          <div className="space-y-1">
            <p role="alert" className="text-xl font-bold leading-[1.2]">
              Camera unavailable
            </p>
            <p className="text-base leading-[1.5]">
              Allow camera access in your browser settings, or choose a photo instead.
            </p>
          </div>
          <button
            type="button"
            onClick={openGallery}
            className="btn-primary min-h-[48px] px-6 text-base"
          >
            Choose a photo
          </button>
        </div>
      ) : (
        <>
          <div ref={frameRef} className="relative mx-5 flex-1 overflow-hidden rounded-[20px]">
            {status === "ready" && <ScanSweep />}
            <FrameCorners />
          </div>
          <p
            role="status"
            className="relative mx-auto mt-4 rounded-full px-4 py-1.5 text-sm font-bold leading-[1.5]"
            style={{ backgroundColor: "rgba(2, 11, 24, 0.72)" }}
          >
            {status === "ready" ? "Place the receipt inside the frame" : "Starting camera…"}
          </p>
          <div className="relative grid grid-cols-3 items-center px-6 py-5">
            <span className="justify-self-start">
              <CameraButton label="Choose from gallery" onClick={openGallery}>
                <ImageIcon size={20} />
              </CameraButton>
            </span>
            <button
              type="button"
              aria-label="Take photo"
              disabled={status !== "ready"}
              onClick={capture}
              className="h-[72px] w-[72px] justify-self-center rounded-full border-4 border-white p-1 transition-transform active:scale-95 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--brand-focus)]"
            >
              <span className="block h-full w-full rounded-full bg-white" />
            </button>
            <span className="justify-self-end">
              {canSwitch && (
                <CameraButton
                  label="Switch camera"
                  onClick={() => setFacing(facing === "environment" ? "user" : "environment")}
                >
                  <RefreshIcon size={20} />
                </CameraButton>
              )}
            </span>
          </div>
        </>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        aria-label="Gallery image"
        tabIndex={-1}
        className="sr-only"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) onPhoto(file);
        }}
      />
    </div>,
    document.body
  );
}

function CameraButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className="inline-flex h-12 w-12 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      style={{
        backgroundColor: pressed ? "#FFFFFF" : "rgba(2, 11, 24, 0.72)",
        color: pressed ? "#023E8A" : "#FFFFFF",
      }}
    >
      {children}
    </button>
  );
}
