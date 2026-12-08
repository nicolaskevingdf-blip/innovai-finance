"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { VideoSrc } from "@/lib/tutorials";

export interface TutorialVideoHandle { seek: (t: number) => void }

/** Player de tutorial: usa a versão vertical em telas em pé (celular) e a horizontal nas demais. */
export const TutorialVideo = forwardRef<TutorialVideoHandle, { src: VideoSrc; autoPlay?: boolean; className?: string; onTime?: (t: number) => void }>(
  function TutorialVideo({ src, autoPlay, className, onTime }, ref) {
    const video = useRef<HTMLVideoElement>(null);
    const [portrait, setPortrait] = useState<boolean | null>(null);
    useEffect(() => {
      const mq = window.matchMedia("(orientation: portrait) and (max-width: 640px)");
      setPortrait(mq.matches);
    }, []);
    useImperativeHandle(ref, () => ({
      seek: (t: number) => { const v = video.current; if (!v) return; v.currentTime = t; void v.play().catch(() => {}); },
    }));
    if (portrait === null) return <div className={className} style={{ aspectRatio: "16 / 9" }} />;
    const file = portrait ? src.v : src.h;
    return (
      <video
        ref={video}
        key={file}
        className={className}
        style={{ aspectRatio: portrait ? "9 / 16" : "16 / 9", maxHeight: portrait ? "70dvh" : undefined }}
        controls
        playsInline
        preload="metadata"
        autoPlay={autoPlay}
        poster={portrait ? src.posterV : src.poster}
        onTimeUpdate={onTime ? (e) => onTime(e.currentTarget.currentTime) : undefined}
      >
        <source src={file} type="video/mp4" />
        Seu navegador não reproduz vídeos.
      </video>
    );
  },
);
