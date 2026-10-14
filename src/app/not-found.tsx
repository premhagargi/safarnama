import Link from "next/link";
import { Meridian } from "@/components/ui/primitives";
import { Scene } from "@/components/art/Scene";

export default function NotFound() {
  return (
    <section className="surface-night relative isolate overflow-hidden">
      <Scene destination={{ slug: "lost", accent: "#16233F", ground: "#0E1626", motif: "route", city: "Nowhere" }} decorative className="absolute inset-0 -z-10 opacity-70" />
      <div className="wrap grid min-h-[70svh] content-center gap-6 py-24">
        <Meridian lead end className="max-w-sm">
          404 · 00.0000° N 00.0000° E
        </Meridian>
        <h1 className="t-display-l max-w-3xl">This page didn’t make the cut.</h1>
        <p className="t-body-l text-ivory-muted">The trips that did are a click away.</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href="/tours/" className="btn btn-primary-night">
            See Tours
          </Link>
          <Link href="/" className="btn btn-ghost-night">
            Go home
          </Link>
        </div>
      </div>
    </section>
  );
}
