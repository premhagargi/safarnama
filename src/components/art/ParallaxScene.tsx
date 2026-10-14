"use client";

import { useRef, type ComponentProps } from "react";
import { useGSAP } from "@gsap/react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { Scene } from "./Scene";

type SceneProps = ComponentProps<typeof Scene>;

/**
 * Wraps destination scene art with subtle ScrollTrigger parallax scrub.
 * Creates depth as the visitor scrolls through editorial headers.
 */
export function ParallaxScene({ className = "", ...props }: SceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced || !containerRef.current) return;

      gsap.to(containerRef.current, {
        y: "14%",
        ease: "none",
        scrollTrigger: {
          trigger: containerRef.current,
          start: "top bottom",
          end: "bottom top",
          scrub: 1.2,
        },
      });
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className={`will-change-transform ${className}`}>
      <Scene {...props} />
    </div>
  );
}
