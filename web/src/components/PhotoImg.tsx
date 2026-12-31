"use client";

import { useEffect, useRef, useState } from "react";
import type { FeedItem } from "@/lib/api";
import { REPORT_IMAGES, reportUrl } from "@/lib/images";
import { thumbUrl } from "@/lib/thumb";
import { OutletIcon } from "./Coverage";

type ImageProps = {
  src: string;
  alt: string;
  eager?: boolean;
  priority?: boolean;
  className?: string;
  fallback?: string;
  onFailure?: (src: string) => void;
};

/** A fresh load boundary per URL. The frame owns geometry, including on error. */
export function PhotoImg(props: ImageProps) {
  return <Preview key={props.src} {...props} />;
}

function Preview({ src, alt, eager, priority = eager, className = "", fallback, onFailure }: ImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    const image = ref.current;
    if (image?.complete) setStatus(image.naturalWidth ? "ready" : "failed");
  }, []);
  useEffect(() => {
    if (status === "failed" && (!fallback || fallback === src)) onFailure?.(src);
  }, [status, src, fallback, onFailure]);
  if (status === "failed" && fallback && fallback !== src) {
    return <Preview src={fallback} alt={alt} eager={eager} priority={priority} className={className} onFailure={onFailure} />;
  }
  if (status === "failed") return <span className="photo-missing">{alt && "Photo unavailable"}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onLoad={() => setStatus("ready")}
      onError={() => setStatus("failed")}
      className={`photo-fade h-full w-full object-cover ${status === "ready" ? "is-ready" : ""} ${className}`}
    />
  );
}

/** Feed payloads carry an outlet credit, but no original-article URL. The
 * containing link opens the record, where every article is individually linked. */
export function feedPhoto(item: FeedItem) {
  return REPORT_IMAGES && item.image_outlet?.name?.trim() && reportUrl(item.image_url)
    ? { src: item.image_url, credit: item.image_outlet } : null;
}

export function FeedPhoto({ photo, kind }: {
  photo: NonNullable<ReturnType<typeof feedPhoto>>;
  kind: "lead" | "row" | "rank" | "card" | "wide";
}) {
  const { src, credit } = photo;
  const small = kind === "row" || kind === "rank";
  const label = `Photo: ${credit.name}`;
  return (
    <figure className={`p-thumb feed-photo feed-photo--${kind}`}>
      <PhotoImg src={small ? thumbUrl(src) : src} fallback={src} alt={label} eager={kind === "lead"} />
      <figcaption className="p-thumb__credit" title={label}>
        <OutletIcon publisher={credit.publisher} domain={credit.domain} code={credit.code} name={credit.name} size={20} />
        <bdi>{credit.name}</bdi>
      </figcaption>
    </figure>
  );
}
