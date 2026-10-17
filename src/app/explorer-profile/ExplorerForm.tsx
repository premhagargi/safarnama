"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";

const LIFE_CHAPTERS = [
  { id: "a", label: "Student", icon: "🎓" },
  { id: "b", label: "Working Professional", icon: "💼" },
  { id: "c", label: "Entrepreneur", icon: "🚀" },
  { id: "d", label: "Business Owner", icon: "🏛️" },
  { id: "e", label: "Other", icon: "✨" },
];

const DREAM_DESTINATIONS = [
  { id: "a", label: "Stargazing in the Atacama Desert", icon: "🌌", location: "Chile" },
  { id: "b", label: "Private island hopping in Raja Ampat", icon: "🏝️", location: "Indonesia" },
  { id: "c", label: "Sailing through the Norwegian Fjords", icon: "⛵", location: "Norway" },
  { id: "d", label: "Unwinding in a secluded Kyoto ryokan", icon: "🍵", location: "Japan" },
  { id: "e", label: "Exploring ancient ruins in Petra", icon: "🏺", location: "Jordan" },
  { id: "f", label: "Custom dream destination", icon: "🗺️", location: "Your Vision" },
];

const COLLECTOR_TRAITS = [
  { label: "Adrenaline & thrill seeker", icon: "⚡" },
  { label: "Hidden gems & secret spots", icon: "🗝️" },
  { label: "Deep cultural immersion", icon: "🏮" },
  { label: "Uncompromising luxury & fine dining", icon: "🥂" },
  { label: "Slow, mindful travel", icon: "🌿" },
  { label: "Spontaneous road trips & last-minute flights", icon: "✈️" },
];

const ESCAPE_KINDS = [
  { label: "Quick weekend getaways", icon: "⚡" },
  { label: "Curated group adventures", icon: "👥" },
  { label: "Premium stays & boutique hotels", icon: "🏨" },
  { label: "Nature & wilderness retreats", icon: "🌲" },
  { label: "Offbeat & untouched destinations", icon: "🏔️" },
];

const WISHLIST_DESTINATIONS = [
  { name: "Pangong Tso", tag: "High Altitude Lake", icon: "💎" },
  { name: "Key Monastery", tag: "Spiti Valley Sanctuary", icon: "🛕" },
  { name: "Sissu", tag: "Lahaul Valley Waterfall", icon: "🌊" },
  { name: "President's Estate", tag: "Architectural Heritage", icon: "🏛️" },
  { name: "Landour", tag: "Colonial Mist & Pines", icon: "🌲" },
  { name: "Northern state", tag: "Himalayan Frontiers", icon: "🏔️" },
  { name: "Bhandardara", tag: "Lakeside Stargazing", icon: "✨" },
  { name: "Chittakula Island", tag: "Secret Estuary Haven", icon: "🏝️" },
  { name: "Thenmala", tag: "Eco-Reserve & Mist", icon: "🍃" },
  { name: "Meghamalai", tag: "High Cloud Tea Forests", icon: "🍵" },
];

const INTERESTS = [
  { name: "Cafe Hopping", icon: "☕" },
  { name: "Pub Crawling", icon: "🍻" },
  { name: "Food Street Walks", icon: "🍜" },
  { name: "Beach Walking", icon: "🏖️" },
  { name: "Day Hiking", icon: "🥾" },
  { name: "Outdoor camping", icon: "⛺" },
  { name: "Heritage & cultural Walking & Monument Tours", icon: "🏛️" },
  { name: "Wildlife Safaris", icon: "🦁" },
  { name: "Boutique & Street Shopping", icon: "🛍️" },
  { name: "Wellness & Spiritual Tourism", icon: "🧘" },
  { name: "Adventure activities", icon: "🧗" },
];

const LIVE_FEEDS = [
  "⚡ Ananya from Bengaluru just unlocked her Explorer Profile",
  "🔥 Kabir from Mumbai claimed an invitation 3 mins ago",
  "✨ Zoya from Delhi submitted her dream horizon wishlist",
  "🧭 Rohan from Hyderabad joined Founding Batch Nº 001",
];

export default function ExplorerForm() {
  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [dob, setDob] = useState("");
  const [lifeChapter, setLifeChapter] = useState("");
  const [lifeChapterOther, setLifeChapterOther] = useState("");
  const [dreamDestination, setDreamDestination] = useState("");
  const [dreamDestinationCustom, setDreamDestinationCustom] = useState("");
  const [collectorTraits, setCollectorTraits] = useState<string[]>([]);
  const [escapeKinds, setEscapeKinds] = useState<string[]>([]);
  const [wishlistDestinations, setWishlistDestinations] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  const [spotsLeft, setSpotsLeft] = useState(47);
  const [liveIndex, setLiveIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submissionId, setSubmissionId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [copied, setCopied] = useState(false);

  const archetype = useMemo(() => {
    if (dreamDestination.includes("Atacama") || interests.includes("Outdoor camping")) {
      return { title: "The Celestial Nomad 🌌", vibe: "Drawn to infinite desert skies, starlight, and solitary wilderness." };
    }
    if (dreamDestination.includes("Kyoto") || collectorTraits.includes("Slow, mindful travel")) {
      return { title: "The Mindful Esthete 🍵", vibe: "Seeking secluded tea sanctuaries, quiet architecture, and deep stillness." };
    }
    if (collectorTraits.includes("Adrenaline & thrill seeker") || interests.includes("Adventure activities")) {
      return { title: "The High-Altitude Pioneer ⚡", vibe: "Living on the edge of uncharted peaks, thrills, and expeditions." };
    }
    if (collectorTraits.includes("Uncompromising luxury & fine dining")) {
      return { title: "The Epicurean Voyager 🥂", vibe: "Curating bespoke elegance, boutique retreats, and fine culinary art." };
    }
    return { title: "The Horizon Collector 🧭", vibe: "Exploring hidden gems, rare sanctuaries, and deep cultural immersion." };
  }, [dreamDestination, interests, collectorTraits]);

  // Rotate live notification every 5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveIndex((prev) => (prev + 1) % LIVE_FEEDS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // Occasional random spot ticker decrement for FOMO
  useEffect(() => {
    const spotTimer = setTimeout(() => {
      setSpotsLeft((prev) => Math.max(38, prev - 1));
    }, 18000);
    return () => clearTimeout(spotTimer);
  }, []);

  // Calculate completion progress
  const progressPercent = useMemo(() => {
    let score = 0;
    if (fullName.trim()) score += 15;
    if (gender) score += 10;
    if (email.trim() && whatsapp.trim()) score += 20;
    else if (email.trim() || whatsapp.trim()) score += 10;
    if (dob) score += 10;
    if (lifeChapter) score += 10;
    if (dreamDestination) score += 15;
    if (collectorTraits.length > 0) score += 10;
    if (wishlistDestinations.length > 0 || interests.length > 0) score += 10;
    return Math.min(100, score);
  }, [
    fullName,
    gender,
    email,
    whatsapp,
    dob,
    lifeChapter,
    dreamDestination,
    collectorTraits,
    wishlistDestinations,
    interests,
  ]);

  const toggleMulti = (
    item: string,
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    if (list.includes(item)) {
      setList(list.filter((x) => x !== item));
    } else {
      setList([...list, item]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!fullName.trim()) {
      setErrorMessage("Please share your name so we know who to invite!");
      window.scrollTo({ top: 300, behavior: "smooth" });
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please provide a valid email address so we can reach you.");
      window.scrollTo({ top: 400, behavior: "smooth" });
      return;
    }
    if (!whatsapp.trim()) {
      setErrorMessage("Please provide your WhatsApp / contact number for VIP invitations.");
      window.scrollTo({ top: 400, behavior: "smooth" });
      return;
    }

    setIsSubmitting(true);

    const payload = {
      fullName,
      gender,
      email,
      whatsapp,
      dob,
      lifeChapter,
      lifeChapterOther,
      dreamDestination,
      dreamDestinationCustom,
      collectorTraits,
      escapeKinds,
      wishlistDestinations,
      interests,
      notes,
    };

    try {
      const res = await fetch("/api/explorer-profile/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        const passId = "EXP-" + Math.floor(100000 + Math.random() * 900000);
        setSubmissionId(passId);
        setSubmitted(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setErrorMessage(
          json.error || "Unable to send your profile at this moment. Please check your network and retry."
        );
      }
    } catch (err: any) {
      console.error("Submission error:", err);
      setErrorMessage(
        "Network connection interrupted. Please try clicking submit again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden font-sans selection:bg-pink-300 selection:text-pink-900 bg-gradient-to-b from-[#FFF5F7] via-[#FFE8EE] to-[#FFF0F5] text-stone-800">
      {/* Ambient background glows */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-pink-300/40 blur-3xl" />
        <div className="absolute top-1/4 -right-32 h-[500px] w-[500px] rounded-full bg-rose-200/50 blur-3xl" />
        <div className="absolute top-2/3 left-1/3 h-80 w-80 rounded-full bg-pink-200/40 blur-3xl" />
        <div className="absolute -bottom-20 right-1/4 h-96 w-96 rounded-full bg-rose-300/30 blur-3xl" />
      </div>

      {/* Top Floating Urgency Bar */}
      <header className="sticky top-0 z-40 border-b border-pink-200/70 bg-white/80 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-2.5 text-xs font-semibold sm:px-6">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-600"></span>
            </span>
            <span className="text-rose-900 tracking-wide uppercase font-bold text-[11px] sm:text-xs">
              FOUNDING BATCH Nº 001 · ONLY {spotsLeft} SPOTS REMAINING
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-rose-700/80">
            <span className="transition-opacity duration-300">
              {LIVE_FEEDS[liveIndex]}
            </span>
          </div>

          <Link
            href="/"
            className="rounded-full border border-pink-300 bg-pink-50/80 px-3 py-1 text-[11px] font-bold text-pink-900 transition hover:bg-pink-100 hover:border-pink-400"
          >
            ← Back to Home
          </Link>
        </div>

        {/* Real-time Dynamic Progress bar */}
        <div className="h-1.5 w-full bg-pink-100">
          <div
            className="h-full bg-gradient-to-r from-pink-400 via-rose-500 to-rose-600 transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        {submitted ? (
          /* ================= SUCCESS CELEBRATION SCREEN ================= */
          <div className="animate-fade-in rounded-3xl border border-pink-200 bg-white/95 p-6 sm:p-12 text-center shadow-2xl backdrop-blur-xl">
            <div className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-tr from-pink-400 to-rose-500 text-5xl shadow-lg shadow-pink-300/50 animate-bounce">
              🎉
            </div>

            <span className="inline-block rounded-full bg-pink-100 px-4 py-1 text-xs font-black uppercase tracking-wider text-rose-700">
              ✦ APPLICATION CONFIRMED ✦
            </span>

            <h1 className="mt-3 text-3xl font-black tracking-tight text-rose-950 sm:text-4xl">
              Welcome to the Inner Circle, {fullName || "Explorer"}! ✨
            </h1>

            {/* Dynamic Archetype Banner */}
            <div className="mx-auto my-6 max-w-lg rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-center">
              <span className="text-[10px] font-black uppercase tracking-widest text-rose-500">
                YOUR EXPLORER ARCHETYPE
              </span>
              <h2 className="mt-1 text-xl font-black text-rose-950">
                {archetype.title}
              </h2>
              <p className="mt-1 text-xs text-rose-800/80">
                {archetype.vibe}
              </p>
            </div>

            <p className="mx-auto mt-2 max-w-lg text-sm sm:text-base text-rose-800/90 leading-relaxed">
              Your Explorer Blueprint has been officially recorded in{" "}
              <strong>Founding Cohort Batch Nº 001</strong>. Our curators have
              received your submission and will reach out with your private invitation.
            </p>

            {/* Boarding Pass Ticket */}
            <div className="mx-auto my-8 max-w-md overflow-hidden rounded-2xl border-2 border-dashed border-rose-300 bg-gradient-to-br from-pink-50 via-rose-50 to-pink-100/60 p-6 text-left shadow-inner">
              <div className="flex items-center justify-between border-b border-rose-200/70 pb-3">
                <span className="font-mono text-xs font-black tracking-widest text-rose-900 uppercase">
                  ONEX DESTINY PASS
                </span>
                <span className="rounded bg-rose-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                  PRIORITY VIP
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-rose-500 font-bold uppercase tracking-wider text-[10px]">Explorer</p>
                  <p className="font-bold text-rose-950 text-sm mt-0.5">{fullName}</p>
                </div>
                <div>
                  <p className="text-rose-500 font-bold uppercase tracking-wider text-[10px]">Pass ID</p>
                  <p className="font-mono font-bold text-rose-900 text-sm mt-0.5">{submissionId}</p>
                </div>
                <div>
                  <p className="text-rose-500 font-bold uppercase tracking-wider text-[10px]">Primary Reach</p>
                  <p className="font-semibold text-rose-900 mt-0.5 truncate">{email}</p>
                </div>
                <div>
                  <p className="text-rose-500 font-bold uppercase tracking-wider text-[10px]">Status</p>
                  <p className="font-semibold text-emerald-700 mt-0.5">● Dispatch Received</p>
                </div>
              </div>
            </div>

            {/* What Happens Next Timeline */}
            <div className="mx-auto my-8 max-w-lg rounded-2xl border border-pink-200 bg-white/70 p-5 text-left">
              <h3 className="text-xs font-black uppercase tracking-wider text-rose-800 border-b border-pink-100 pb-2 mb-3">
                What Happens Next
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">✓</span>
                  <div>
                    <p className="font-bold text-rose-950">1. Blueprint Dispatched & Secured</p>
                    <p className="text-rose-700/80 text-[11px]">Your profile and travel criteria are logged in Founding Batch Nº 001.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700 font-bold text-[11px]">2</span>
                  <div>
                    <p className="font-bold text-rose-950">2. Curator Matching</p>
                    <p className="text-rose-700/80 text-[11px]">Our expedition architects map your interests to unreleased itineraries.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pink-100 text-pink-700 font-bold text-[11px]">3</span>
                  <div>
                    <p className="font-bold text-rose-950">3. Private Priority Invitation</p>
                    <p className="text-rose-700/80 text-[11px]">You receive early access to claim your spot before public announcement.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Share / Companion Invite */}
            <div className="mx-auto mb-8 max-w-lg rounded-2xl border border-dashed border-rose-300 bg-rose-50/50 p-4">
              <p className="text-xs font-bold text-rose-900">
                Traveling with someone special?
              </p>
              <p className="text-[11px] text-rose-700/80 mt-0.5">
                Share this link so your travel companion can unlock their explorer profile before Batch Nº 001 spots fill up.
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText("https://onexdestiny.com/explorer-profile/");
                    setCopied(true);
                    setTimeout(() => setCopied(false), 3000);
                  }}
                  className="rounded-full border border-pink-300 bg-white px-4 py-1.5 text-xs font-bold text-rose-800 shadow-xs hover:bg-pink-50 transition"
                >
                  {copied ? "Link Copied! 📋" : "Copy Invitation Link 🔗"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    "Hey! I just unlocked my Explorer Profile for ONEX DESTINY's founding cohort. Join before Batch Nº 001 closes: https://onexdestiny.com/explorer-profile/"
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                >
                  Share on WhatsApp 💬
                </a>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href="/"
                className="w-full sm:w-auto rounded-full bg-gradient-to-r from-pink-500 to-rose-600 px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-300/40 transition hover:from-pink-600 hover:to-rose-700 hover:scale-[1.02]"
              >
                Return to ONEX DESTINY Homepage →
              </Link>
            </div>
          </div>
        ) : (
          /* ================= MAIN FORM EXPERIENCE ================= */
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Hero Header */}
            <div className="text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-pink-300/80 bg-white/80 px-4 py-1.5 text-xs font-black tracking-widest uppercase text-rose-700 shadow-xs backdrop-blur-xs">
                <span>✦</span>
                <span>FOUNDING EXPLORER INVITATION</span>
                <span>✦</span>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-rose-950 sm:text-5xl font-serif">
                Explorer Profile
              </h1>

              <p className="mt-3 text-lg font-bold text-rose-600 sm:text-xl">
                Your Next Great Story Starts Here ✨
              </p>

              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-rose-800/80 sm:text-base">
                We're building something exclusive for people who want more than
                ordinary trips. Tell us what makes you tick, and let's discover
                your explorer personality!
              </p>

              {/* Urgency Ribbon Card */}
              <div className="mx-auto mt-6 flex max-w-md items-center justify-center gap-3 rounded-2xl border border-rose-200/90 bg-rose-50/80 p-3 text-xs text-rose-900 shadow-xs">
                <span className="text-base">⏳</span>
                <span>
                  <strong>Batch Nº 001 Closes Soon:</strong> Profiles are
                  curated in the sequence they arrive. Complete yours below.
                </span>
              </div>
            </div>

            {/* Error Message Alert */}
            {errorMessage && (
              <div className="rounded-2xl border border-red-300 bg-red-50 p-4 text-center text-sm font-bold text-red-700 shadow-xs">
                ⚠️ {errorMessage}
              </div>
            )}

            {/* ---------------- QUESTION 1: NAME ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">1</span>
                <span>IDENTITY</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                What should we call our next explorer? <span className="text-rose-500">*</span>
              </h2>
              <div className="mt-4">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 px-5 py-3.5 text-base font-semibold text-rose-950 placeholder:text-rose-300 focus:border-rose-500 focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-rose-200/60 transition"
                />
              </div>
            </section>

            {/* ---------------- QUESTION 2: GENDER ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">2</span>
                <span>GENDER</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                Gender
              </h2>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {["Female", "Male", "Prefer not to say"].map((opt) => {
                  const selected = gender === opt;
                  return (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => setGender(opt)}
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold transition-all ${
                        selected
                          ? "border-rose-500 bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-200 scale-[1.02]"
                          : "border-pink-200 bg-pink-50/30 text-rose-900 hover:border-pink-300 hover:bg-pink-100/50"
                      }`}
                    >
                      <span>{selected ? "✓" : "○"}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ---------------- QUESTION 3: CONTACT (EMAIL + WHATSAPP) ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">3</span>
                <span>INVITATION DISPATCH</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                Where can we reach you when adventure calls? <span className="text-rose-500">*</span>
              </h2>
              <p className="mt-1 text-xs text-rose-700/80 font-medium">
                We respect your inbox—only true updates and invitations.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-rose-900 mb-1.5">
                    Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                    className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 px-5 py-3.5 text-base font-semibold text-rose-950 placeholder:text-rose-300 focus:border-rose-500 focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-rose-200/60 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-rose-900 mb-1.5">
                    Contact / WhatsApp Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 px-5 py-3.5 text-base font-semibold text-rose-950 placeholder:text-rose-300 focus:border-rose-500 focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-rose-200/60 transition"
                  />
                </div>
              </div>
            </section>

            {/* ---------------- QUESTION 4: DATE OF BIRTH ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">4</span>
                <span>ORIGIN</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                When did your story begin?
              </h2>
              <p className="mt-1 text-xs text-rose-700/80 font-medium">
                Date of birth
              </p>
              <div className="mt-4 max-w-sm">
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 px-5 py-3.5 text-base font-semibold text-rose-950 focus:border-rose-500 focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-rose-200/60 transition"
                />
              </div>
            </section>

            {/* ---------------- QUESTION 5: CHAPTER OF LIFE ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">5</span>
                <span>LIFE STAGE</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                Which chapter of life are you in?
              </h2>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {LIFE_CHAPTERS.map((chap) => {
                  const selected = lifeChapter === chap.label;
                  return (
                    <button
                      type="button"
                      key={chap.id}
                      onClick={() => setLifeChapter(chap.label)}
                      className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? "border-rose-500 bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-200 scale-[1.01]"
                          : "border-pink-200 bg-pink-50/30 text-rose-900 hover:border-pink-300 hover:bg-pink-100/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold opacity-80 uppercase">
                          {chap.id}
                        </span>
                        <span className="font-bold text-sm">{chap.label}</span>
                      </div>
                      <span className="text-xl">{chap.icon}</span>
                    </button>
                  );
                })}
              </div>

              {lifeChapter === "Other" && (
                <div className="mt-3">
                  <input
                    type="text"
                    value={lifeChapterOther}
                    onChange={(e) => setLifeChapterOther(e.target.value)}
                    placeholder="Tell us about your current chapter..."
                    className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 px-5 py-3 text-sm font-semibold text-rose-950 focus:border-rose-500 focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-rose-200/60 transition"
                  />
                </div>
              )}
            </section>

            {/* ---------------- QUESTION 6: DREAM DISAPPEARANCE DESTINATION ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">6</span>
                <span>HORIZONS</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                If the world were yours to explore, where would you disappear to?
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-3">
                {DREAM_DESTINATIONS.map((dest) => {
                  const selected = dreamDestination === dest.label;
                  return (
                    <button
                      type="button"
                      key={dest.id}
                      onClick={() => setDreamDestination(dest.label)}
                      className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? "border-rose-500 bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-200 scale-[1.01]"
                          : "border-pink-200 bg-pink-50/30 text-rose-900 hover:border-pink-300 hover:bg-pink-100/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs font-bold opacity-80 uppercase">
                          {dest.id}
                        </span>
                        <div>
                          <p className="font-bold text-sm">{dest.label}</p>
                          <p className={`text-xs ${selected ? "text-pink-100" : "text-rose-600/70"}`}>
                            {dest.location}
                          </p>
                        </div>
                      </div>
                      <span className="text-xl">{dest.icon}</span>
                    </button>
                  );
                })}
              </div>

              {dreamDestination === "Custom dream destination" && (
                <div className="mt-3">
                  <input
                    type="text"
                    value={dreamDestinationCustom}
                    onChange={(e) => setDreamDestinationCustom(e.target.value)}
                    placeholder="Where is your heart's secret destination?"
                    className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 px-5 py-3 text-sm font-semibold text-rose-950 focus:border-rose-500 focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-rose-200/60 transition"
                  />
                </div>
              )}
            </section>

            {/* ---------------- QUESTION 7: TOURIST VS EXPERIENCE COLLECTOR ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">7</span>
                <span>EXPLORER ARCHETYPE</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                Are you a tourist or an experience collector?
              </h2>
              <p className="mt-1 text-xs text-rose-700/80 font-medium">
                Select all that apply.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {COLLECTOR_TRAITS.map((item) => {
                  const selected = collectorTraits.includes(item.label);
                  return (
                    <button
                      type="button"
                      key={item.label}
                      onClick={() =>
                        toggleMulti(item.label, collectorTraits, setCollectorTraits)
                      }
                      className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? "border-rose-500 bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-200 scale-[1.01]"
                          : "border-pink-200 bg-pink-50/30 text-rose-900 hover:border-pink-300 hover:bg-pink-100/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-base">{selected ? "☑" : "☐"}</span>
                        <span className="font-bold text-sm">{item.label}</span>
                      </div>
                      <span className="text-xl">{item.icon}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ---------------- QUESTION 8: KIND OF ESCAPE ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">8</span>
                <span>ESCAPE STYLE</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                What's your kind of escape?
              </h2>
              <p className="mt-1 text-xs text-rose-700/80 font-medium">
                Select all that apply.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ESCAPE_KINDS.map((item) => {
                  const selected = escapeKinds.includes(item.label);
                  return (
                    <button
                      type="button"
                      key={item.label}
                      onClick={() =>
                        toggleMulti(item.label, escapeKinds, setEscapeKinds)
                      }
                      className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? "border-rose-500 bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-200 scale-[1.01]"
                          : "border-pink-200 bg-pink-50/30 text-rose-900 hover:border-pink-300 hover:bg-pink-100/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-base">{selected ? "☑" : "☐"}</span>
                        <span className="font-bold text-sm">{item.label}</span>
                      </div>
                      <span className="text-xl">{item.icon}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ---------------- QUESTION 9: TOURIST DESTINATION WISHLIST ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">9</span>
                <span>BUCKET LIST</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                Tourist destination wishlist
              </h2>
              <p className="mt-1 text-xs text-rose-700/80 font-medium">
                Which of these sanctuaries are calling you? Select all that apply.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {WISHLIST_DESTINATIONS.map((dest) => {
                  const selected = wishlistDestinations.includes(dest.name);
                  return (
                    <button
                      type="button"
                      key={dest.name}
                      onClick={() =>
                        toggleMulti(
                          dest.name,
                          wishlistDestinations,
                          setWishlistDestinations
                        )
                      }
                      className={`flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? "border-rose-500 bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-200 scale-[1.01]"
                          : "border-pink-200 bg-pink-50/30 text-rose-900 hover:border-pink-300 hover:bg-pink-100/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-base">{selected ? "☑" : "☐"}</span>
                        <div>
                          <p className="font-bold text-sm">{dest.name}</p>
                          <p
                            className={`text-xs ${
                              selected ? "text-pink-100" : "text-rose-600/70"
                            }`}
                          >
                            {dest.tag}
                          </p>
                        </div>
                      </div>
                      <span className="text-xl">{dest.icon}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ---------------- QUESTION 10: INTERESTS & DOPAMINE ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">10</span>
                <span>INTERESTS & VIBES</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                Interests & Travel Vibes
              </h2>
              <p className="mt-1 text-xs text-rose-700/80 font-medium">
                What sparks your wanderlust the most? Select all that apply.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                {INTERESTS.map((item) => {
                  const selected = interests.includes(item.name);
                  return (
                    <button
                      type="button"
                      key={item.name}
                      onClick={() =>
                        toggleMulti(item.name, interests, setInterests)
                      }
                      className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-bold transition-all ${
                        selected
                          ? "border-rose-500 bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-md shadow-pink-200 scale-105"
                          : "border-pink-200 bg-pink-50/50 text-rose-900 hover:border-pink-300 hover:bg-pink-100"
                      }`}
                    >
                      <span>{item.icon}</span>
                      <span>{item.name}</span>
                      {selected && <span className="ml-1 text-xs">✓</span>}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ---------------- OPTIONAL: SPECIAL NOTES ---------------- */}
            <section className="rounded-3xl border border-pink-200/90 bg-white/85 p-6 shadow-sm backdrop-blur-md transition hover:border-pink-300 sm:p-8">
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-rose-500">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-100 text-[11px] font-bold">✦</span>
                <span>YOUR VISION</span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-rose-950 sm:text-2xl">
                Any secret wishlist or travel dreams you'd like us to know?
              </h2>
              <div className="mt-4">
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tell us what makes a journey unforgettable for you..."
                  className="w-full rounded-2xl border border-pink-200 bg-pink-50/40 p-4 text-sm font-semibold text-rose-950 placeholder:text-rose-300 focus:border-rose-500 focus:bg-white focus:outline-hidden focus:ring-4 focus:ring-rose-200/60 transition"
                />
              </div>
            </section>

            {/* ---------------- SUBMISSION ACTION & FOMO FOOTER ---------------- */}
            <div className="rounded-3xl border-2 border-rose-300/80 bg-gradient-to-b from-white/90 to-pink-50/90 p-6 sm:p-8 text-center shadow-xl backdrop-blur-md">
              <div className="mb-4 flex items-center justify-center gap-2 font-mono text-xs font-bold text-rose-700 uppercase tracking-widest">
                <span>🔥</span>
                <span>FOUNDING BATCH Nº 001 · {spotsLeft} SPOTS REMAINING</span>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full rounded-full bg-gradient-to-r from-pink-500 via-rose-500 to-rose-600 px-8 py-4 text-base font-black text-white shadow-xl shadow-rose-300/60 transition-all hover:scale-[1.02] hover:shadow-2xl hover:shadow-rose-400/50 active:scale-95 ${
                  isSubmitting ? "opacity-75 cursor-wait" : ""
                }`}
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg
                      className="h-5 w-5 animate-spin text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                      ></path>
                    </svg>
                    Dispatching Profile to Founding Team...
                  </span>
                ) : (
                  <span>SUBMIT EXPLORER PROFILE & CLAIM ACCESS ✨</span>
                )}
              </button>

              <p className="mt-3 text-xs text-rose-600/70 font-medium">
                🔒 Your response is strictly confidential. Only curated invitations will be sent.
              </p>
            </div>
          </form>
        )}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-pink-200/60 bg-white/40 py-6 text-center text-xs text-rose-900/60">
        <p>© {new Date().getFullYear()} ONEX DESTINY · Private Travel Society. All rights reserved.</p>
      </footer>
    </div>
  );
}
