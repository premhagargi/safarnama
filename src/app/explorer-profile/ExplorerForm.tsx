"use client";

import { ConsentCheck, CONSENT_MISSING } from "@/components/legal/ConsentCheck";
import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import DestinationRevealPass from "@/components/card/DestinationRevealPass";
import { getRandomDestination, RevealDestination } from "@/data/revealDestinations";
import { toast } from "sonner";
import { ApiError, guestMessage } from "@/lib/client-api";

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
  { id: "f", label: "Custom dream destination", icon: "🗺️", location: "Your Secret Vision" },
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
  const [wishlistDestinations, setWishlistDestinations] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [notes, setNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submissionId, setSubmissionId] = useState("");
  const [revealedDestination, setRevealedDestination] = useState<RevealDestination | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [copied, setCopied] = useState(false);

  // Instant Phone Duplicate Validation State
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);
  const [phoneDuplicateError, setPhoneDuplicateError] = useState("");
  const phoneCheckTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Background Ambient Audio (suppressed volume)
  const [isHydrated, setIsHydrated] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    const audio = new Audio("/audio/form-ambient.mp3");
    audio.loop = true;
    audio.volume = 0.22; // Comfortable ambient volume
    audio.preload = "auto";
    audioRef.current = audio;

    const onPlay = () => setIsPlayingAudio(true);
    const onPause = () => setIsPlayingAudio(false);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    const events = [
      "mousemove",
      "pointermove",
      "pointerdown",
      "mousedown",
      "touchstart",
      "touchend",
      "wheel",
      "scroll",
      "keydown",
      "click",
      "focus"
    ];

    const playAudio = () => {
      audio.muted = false;
      audio.volume = 0.22;
      const promise = audio.play();
      if (promise !== undefined) {
        promise
          .then(() => {
            setIsPlayingAudio(true);
            cleanupListeners();
          })
          .catch(() => {
            // If browser restricted unmuted autoplay, immediately begin playing muted
            // so stream is active and un-mutes on user's first touch/scroll/key
            if (audio.paused) {
              audio.muted = true;
              audio.play().catch(() => {});
            }
          });
      }
    };

    const cleanupListeners = () => {
      events.forEach((ev) => window.removeEventListener(ev, playAudio));
      window.removeEventListener("load", playAudio);
      window.removeEventListener("pageshow", playAudio);
    };

    // 1. Immediately attempt playback on page entry
    playAudio();
    window.addEventListener("load", playAudio);
    window.addEventListener("pageshow", playAudio);

    // 2. Unlock immediately on any first gesture
    events.forEach((ev) => {
      window.addEventListener(ev, playAudio, { passive: true });
    });

    return () => {
      cleanupListeners();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.pause();
      audio.src = "";
    };
  }, []);

  const toggleAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused || audio.muted) {
      audio.muted = false;
      audio.volume = 0.22;
      audio.play().then(() => setIsPlayingAudio(true)).catch(console.error);
    } else {
      audio.pause();
      setIsPlayingAudio(false);
    }
  };

  // Field validation state
  const [errors, setErrors] = useState<{
    fullName?: string;
    gender?: string;
    email?: string;
    whatsapp?: string;
    lifeChapter?: string;
    lifeChapterOther?: string;
    wishlistDestinations?: string;
    interests?: string;
  }>({});
  const [touched, setTouched] = useState<{
    fullName?: boolean;
    gender?: boolean;
    email?: boolean;
    whatsapp?: boolean;
    lifeChapter?: boolean;
    lifeChapterOther?: boolean;
    wishlistDestinations?: boolean;
    interests?: boolean;
  }>({});

  const validateFullName = (val: string) => {
    if (!val.trim()) return "Please enter your full name.";
    return "";
  };

  const validateGender = (val: string) => {
    if (!val) return "Please select your gender.";
    return "";
  };

  const validateEmail = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return "Please enter your email address.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) return "Please enter a valid email address (e.g. name@example.com).";
    return "";
  };

  const validateWhatsapp = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return "Please enter your contact or WhatsApp number.";
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length < 10) return "Please enter a valid phone number (at least 10 digits).";
    return "";
  };

  const validateLifeChapter = (val: string) => {
    if (!val) return "Please select your current chapter of life.";
    return "";
  };

  const validateLifeChapterOther = (val: string, chapter: string) => {
    if (chapter === "Other" && !val.trim()) return "Please describe your current chapter.";
    return "";
  };

  const validateWishlist = (list: string[]) => {
    if (list.length === 0) return "Please select at least one sanctuary or destination.";
    return "";
  };

  const validateInterests = (list: string[]) => {
    if (list.length === 0) return "Please select at least one travel interest or vibe.";
    return "";
  };

  const handleFullNameChange = (val: string) => {
    setFullName(val);
    if (touched.fullName) {
      const err = validateFullName(val);
      setErrors((prev) => ({ ...prev, fullName: err || undefined }));
    }
  };

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (touched.email) {
      const err = validateEmail(val);
      setErrors((prev) => ({ ...prev, email: err || undefined }));
    }
  };

  const handleWhatsappChange = (val: string) => {
    setWhatsapp(val);
    setPhoneDuplicateError(""); // Immediately clears duplicate error when input changes
    if (touched.whatsapp) {
      const err = validateWhatsapp(val);
      setErrors((prev) => ({ ...prev, whatsapp: err || undefined }));
    }

    // Clear previous check timer
    if (phoneCheckTimerRef.current) {
      clearTimeout(phoneCheckTimerRef.current);
    }

    // Debounced Instagram-style availability check (fires when input is sufficiently complete)
    const digits = val.replace(/\D/g, "");
    if (digits.length >= 10) {
      setIsCheckingPhone(true);
      phoneCheckTimerRef.current = setTimeout(async () => {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 8000);
          try {
            const res = await fetch("/api/explorer-profile/check-phone/", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ phone: val }),
              signal: ctrl.signal,
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.available === false) {
              setPhoneDuplicateError(
                data.error || "This phone number has already been used to join the Explorer list."
              );
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {
          // Gracefully ignore network errors during live validation
        } finally {
          setIsCheckingPhone(false);
        }
      }, 350);
    } else {
      setIsCheckingPhone(false);
    }
  };

  const handleLifeChapterOtherChange = (val: string) => {
    setLifeChapterOther(val);
    if (touched.lifeChapterOther) {
      const err = validateLifeChapterOther(val, lifeChapter);
      setErrors((prev) => ({ ...prev, lifeChapterOther: err || undefined }));
    }
  };

  const handleFullNameBlur = () => {
    setTouched((prev) => ({ ...prev, fullName: true }));
    const err = validateFullName(fullName);
    setErrors((prev) => ({ ...prev, fullName: err || undefined }));
  };

  const handleEmailBlur = () => {
    setTouched((prev) => ({ ...prev, email: true }));
    const err = validateEmail(email);
    setErrors((prev) => ({ ...prev, email: err || undefined }));
  };

  const handleWhatsappBlur = (e?: React.FocusEvent<HTMLInputElement>) => {
    setTouched((prev) => ({ ...prev, whatsapp: true }));
    const val = e?.target ? e.target.value : whatsapp;
    const err = validateWhatsapp(val);
    setErrors((prev) => ({ ...prev, whatsapp: err || undefined }));
  };

  const handleLifeChapterOtherBlur = () => {
    setTouched((prev) => ({ ...prev, lifeChapterOther: true }));
    const err = validateLifeChapterOther(lifeChapterOther, lifeChapter);
    setErrors((prev) => ({ ...prev, lifeChapterOther: err || undefined }));
  };

  const archetype = useMemo(() => {
    if (dreamDestination.includes("Atacama") || interests.includes("Outdoor camping")) {
      return { title: "The Celestial Nomad 🌌", vibe: "Drawn to infinite desert skies, starlight, and solitary wilderness." };
    }
    if (dreamDestination.includes("Kyoto") || interests.includes("Wellness & Spiritual Tourism")) {
      return { title: "The Mindful Esthete 🍵", vibe: "Seeking secluded tea sanctuaries, quiet architecture, and deep stillness." };
    }
    if (interests.includes("Adventure activities") || interests.includes("Day Hiking")) {
      return { title: "The High-Altitude Pioneer ⚡", vibe: "Living on the edge of uncharted peaks, thrills, and expeditions." };
    }
    if (interests.includes("Boutique & Street Shopping") || interests.includes("Pub Crawling")) {
      return { title: "The Epicurean Voyager 🥂", vibe: "Curating vibrant city vibes, boutique finds, and fine culinary art." };
    }
    return { title: "The Horizon Collector 🧭", vibe: "Exploring hidden sanctuaries and rare cultural immersion far beyond the tourist trail." };
  }, [dreamDestination, interests]);

  // Calculate completion progress
  const progressPercent = useMemo(() => {
    let score = 0;
    if (fullName.trim()) score += 20;
    if (gender) score += 10;
    if (email.trim() && whatsapp.trim()) score += 25;
    else if (email.trim() || whatsapp.trim()) score += 15;
    if (dob) score += 10;
    if (lifeChapter) score += 10;
    if (dreamDestination) score += 15;
    if (wishlistDestinations.length > 0 || interests.length > 0) score += 10;
    return Math.min(100, Math.max(10, score));
  }, [fullName, gender, email, whatsapp, dob, lifeChapter, dreamDestination, wishlistDestinations, interests]);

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

  const handleSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setErrorMessage("");

    const consentBox = document.querySelector<HTMLInputElement>('input[name="consent"]');
    if (consentBox && !consentBox.checked) {
      setErrorMessage(CONSENT_MISSING);
      consentBox.focus();
      return;
    }

    const nameErr = validateFullName(fullName);
    const genderErr = validateGender(gender);
    const emailErr = validateEmail(email);
    const waErr = validateWhatsapp(whatsapp);
    const chapterErr = validateLifeChapter(lifeChapter);
    const chapErr = validateLifeChapterOther(lifeChapterOther, lifeChapter);
    const wishErr = validateWishlist(wishlistDestinations);
    const intErr = validateInterests(interests);

    const newErrors: {
      fullName?: string;
      gender?: string;
      email?: string;
      whatsapp?: string;
      lifeChapter?: string;
      lifeChapterOther?: string;
      wishlistDestinations?: string;
      interests?: string;
    } = {};

    if (nameErr) newErrors.fullName = nameErr;
    if (genderErr) newErrors.gender = genderErr;
    if (emailErr) newErrors.email = emailErr;
    if (waErr) newErrors.whatsapp = waErr;
    if (chapterErr) newErrors.lifeChapter = chapterErr;
    if (chapErr) newErrors.lifeChapterOther = chapErr;
    if (wishErr) newErrors.wishlistDestinations = wishErr;
    if (intErr) newErrors.interests = intErr;

    if (phoneDuplicateError) {
      document.getElementById("exp-whatsapp")?.focus();
      document.getElementById("card-reach")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setTouched({
        fullName: true,
        gender: true,
        email: true,
        whatsapp: true,
        lifeChapter: true,
        lifeChapterOther: true,
        wishlistDestinations: true,
        interests: true,
      });

      // Scroll and focus first invalid card
      if (newErrors.fullName) {
        document.getElementById("exp-fullName")?.focus();
        document.getElementById("card-identity")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (newErrors.gender) {
        document.getElementById("card-gender")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (newErrors.email) {
        document.getElementById("exp-email")?.focus();
        document.getElementById("card-reach")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (newErrors.whatsapp) {
        document.getElementById("exp-whatsapp")?.focus();
        document.getElementById("card-reach")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (newErrors.lifeChapter || newErrors.lifeChapterOther) {
        if (newErrors.lifeChapterOther) document.getElementById("exp-lifeChapterOther")?.focus();
        document.getElementById("card-lifeChapter")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (newErrors.wishlistDestinations) {
        document.getElementById("card-wishlist")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (newErrors.interests) {
        document.getElementById("card-interests")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      toast.error("Required information missing", {
        description: "Please complete the highlighted profile fields.",
      });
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
      collectorTraits: [],
      escapeKinds: [],
      wishlistDestinations,
      interests,
      notes,
    };

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(new DOMException("Timed out", "TimeoutError")), 15000);
      let res: Response;
      try {
        res = await fetch("/api/explorer-profile/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: ctrl.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      const json = await res.json().catch(() => ({}));

      if (res.ok && json.success) {
        const passId = "EXP-" + Math.floor(100000 + Math.random() * 900000);
        setSubmissionId(passId);
        // Select one destination randomly across India — strictly random and independent of answers
        const randomDest = getRandomDestination();
        setRevealedDestination(randomDest);
        setSubmitted(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
        toast.success("Your explorer profile is saved", {
          description: "Welcome to Batch Nº 001. Your metal membership card pass has been issued.",
        });
      } else {
        if (json.isDuplicatePhone || res.status === 409) {
          const duplicateMsg = json.error || "This phone number has already been used to join the Explorer list.";
          setPhoneDuplicateError(duplicateMsg);
          document.getElementById("exp-whatsapp")?.focus();
          document.getElementById("card-reach")?.scrollIntoView({ behavior: "smooth", block: "center" });
          toast.error("That number is already on the Explorer list", { description: duplicateMsg });
        } else {
          const errMsg = guestMessage(new ApiError(typeof json.error === "string" ? json.error : "", res.status), "We couldn't send your profile. Try again.");
          setErrorMessage(errMsg);
          toast.error("Your profile wasn't saved", { description: `${errMsg} Your answers are still here.` });
        }
      }
    } catch (err: unknown) {
      const isTimeout = err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError");
      const netMsg = isTimeout
        ? "Submission took too long. Please check your connection and try again."
        : "The connection dropped. Your answers are still here: send again.";
      setErrorMessage(netMsg);
      toast.error("Your profile wasn't saved", { description: netMsg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="exp-wrapper" data-hydrated={isHydrated ? "true" : "false"}>
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&display=swap');

        .exp-wrapper {
          min-height: 100vh;
          background: linear-gradient(180deg, #F4FAFD 0%, #E3F3FB 40%, #EEF7FB 100%);
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          letter-spacing: -0.01em;
          color: #0B2A3F;
          position: relative;
          overflow-x: hidden;
          padding-bottom: 60px;
        }
        .exp-header {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          width: 100%;
          z-index: 999;
          background: rgba(244, 250, 253, 0.96);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(26, 110, 150, 0.25);
          box-shadow: 0 4px 20px rgba(11, 53, 80, 0.07);
        }
        .exp-header-inner {
          max-width: 780px;
          margin: 0 auto;
          padding: 12px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .exp-brand {
          font-weight: 500;
          font-size: 13px;
          letter-spacing: 0.2em;
          color: #0B3550;
          text-transform: uppercase;
        }
        .exp-back {
          text-decoration: none;
          color: #12577A;
          background: #E3F3FB;
          border: 1px solid rgba(26, 110, 150, 0.3);
          padding: 6px 14px;
          border-radius: 9999px;
          font-size: 12px;
          font-weight: 400;
          letter-spacing: -0.01em;
          transition: all 0.2s;
        }
        .exp-back:hover {
          background: #BFEAF0;
          border-color: rgba(92, 201, 214, 0.6);
        }
        .exp-audio-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: #E3F3FB;
          border: 1px solid rgba(26, 110, 150, 0.3);
          color: #1A6E96;
          width: 32px;
          height: 32px;
          padding: 0;
          border-radius: 9999px;
          font-size: 14px;
          line-height: 1;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .exp-audio-btn:hover {
          background: #BFEAF0;
          border-color: rgba(92, 201, 214, 0.6);
          transform: translateY(-1px);
        }
        .exp-audio-btn.muted {
          color: #4A6A80;
          background: #F4FAFD;
          border-color: rgba(26, 110, 150, 0.2);
        }
        .exp-sound-waves {
          display: inline-flex;
          align-items: flex-end;
          gap: 2px;
          height: 11px;
          margin-left: 2px;
        }
        .exp-wave-bar {
          width: 2px;
          background: #1A6E96;
          border-radius: 1px;
          animation: expWavePulse 1.2s ease-in-out infinite alternate;
        }
        .exp-wave-bar.w1 { height: 5px; animation-delay: 0s; }
        .exp-wave-bar.w2 { height: 11px; animation-delay: 0.3s; }
        .exp-wave-bar.w3 { height: 7px; animation-delay: 0.6s; }
        @keyframes expWavePulse {
          0% { height: 3px; }
          100% { height: 11px; }
        }
        .exp-progress-bar {
          width: 100%;
          height: 5px;
          background: #BFEAF0;
        }
        .exp-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #3BA4D9, #1A6E96, #0B3550);
          box-shadow: 0 0 8px rgba(26, 110, 150, 0.35);
          transition: width 0.4s ease;
        }
        .exp-main {
          max-width: 760px;
          margin: 0 auto;
          padding: 85px 20px 20px 20px;
          position: relative;
          z-index: 10;
        }
        .exp-hero {
          text-align: center;
          margin-bottom: 36px;
        }
        .exp-hero-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: rgba(255, 255, 255, 0.9);
          border: 1px solid rgba(26, 110, 150, 0.4);
          padding: 5px 16px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.18em;
          color: #1A6E96;
          text-transform: uppercase;
          margin-bottom: 14px;
        }
        .exp-hero h1 {
          font-family: 'Cormorant Garamond', Georgia, serif;
          font-size: clamp(34px, 5.5vw, 50px);
          font-weight: 500;
          color: #062238;
          line-height: 1.05;
          letter-spacing: -0.02em;
          margin-bottom: 8px;
        }
        .exp-hero-sub {
          font-size: clamp(17px, 3vw, 22px);
          font-weight: 500;
          letter-spacing: -0.02em;
          color: #1A6E96;
          margin-bottom: 12px;
        }
        .exp-hero-desc {
          font-size: 15px;
          color: #4A6A80;
          max-width: 580px;
          margin: 0 auto;
          line-height: 1.6;
          letter-spacing: -0.01em;
          font-weight: 400;
        }
        .exp-card {
          background: rgba(255, 255, 255, 0.93);
          border: 1.5px solid rgba(26, 110, 150, 0.2);
          border-radius: 26px;
          padding: 24px;
          margin-bottom: 20px;
          box-shadow: 0 8px 24px -8px rgba(11, 53, 80, 0.08);
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .exp-card:hover {
          border-color: rgba(92, 201, 214, 0.5);
          box-shadow: 0 12px 30px -8px rgba(11, 53, 80, 0.12);
        }
        .exp-step-tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 10px;
          font-weight: 500;
          color: #1A6E96;
          text-transform: uppercase;
          letter-spacing: 0.18em;
          margin-bottom: 6px;
        }
        .exp-step-tag .num {
          width: 18px;
          height: 18px;
          background: #E3F3FB;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          color: #0B3550;
          font-weight: 500;
        }
        .exp-card h2 {
          font-size: 18px;
          font-weight: 500;
          letter-spacing: -0.025em;
          color: #062238;
          margin-bottom: 4px;
        }
        .exp-card-desc {
          font-size: 12px;
          color: #4A6A80;
          margin-bottom: 16px;
          font-weight: 400;
          letter-spacing: -0.01em;
        }
        .exp-input {
          width: 100%;
          background: #F4FAFD;
          border: 1.5px solid rgba(26, 110, 150, 0.25);
          border-radius: 24px;
          padding: 13px 18px;
          font-size: 15px;
          font-family: 'Inter', inherit;
          font-weight: 400;
          letter-spacing: -0.01em;
          color: #062238;
          transition: all 0.2s;
          box-sizing: border-box;
        }
        .exp-input:focus {
          outline: none;
          background: #ffffff;
          border-color: #1A6E96;
          box-shadow: 0 0 0 4px rgba(26, 110, 150, 0.12);
        }
        .exp-input.exp-input-error {
          border-color: #ef4444 !important;
          background: #fff8f8 !important;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.15) !important;
        }
        .exp-input.exp-input-error:focus {
          border-color: #dc2626 !important;
          box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.2) !important;
        }
        .exp-field-error {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 6px;
          font-size: 12px;
          font-weight: 400;
          color: #dc2626;
          animation: expFadeIn 0.2s ease-in-out;
        }
        .exp-card.exp-card-error {
          border-color: #ef4444 !important;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.12), 0 8px 24px -8px rgba(239, 68, 68, 0.12) !important;
        }
        .exp-selection-error {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 12px;
          padding: 8px 14px;
          background: #FEF2F2;
          border: 1px solid rgba(239, 68, 68, 0.25);
          border-radius: 16px;
          font-size: 12.5px;
          font-weight: 400;
          color: #dc2626;
          animation: expFadeIn 0.2s ease-in-out;
        }
        @keyframes expFadeIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .exp-input-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 14px;
        }
        @media (min-width: 600px) {
          .exp-input-grid-2 { grid-template-columns: 1fr 1fr; }
        }
        .exp-label {
          display: block;
          font-size: 10px;
          font-weight: 500;
          text-transform: uppercase;
          letter-spacing: 0.18em;
          color: #12577A;
          margin-bottom: 6px;
        }
        .exp-opt-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 10px;
        }
        @media (min-width: 560px) {
          .exp-grid-2 { grid-template-columns: 1fr 1fr; }
          .exp-grid-3 { grid-template-columns: repeat(3, 1fr); }
        }
        .exp-btn {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          background: #F4FAFD;
          border: 1.5px solid rgba(26, 110, 150, 0.22);
          border-radius: 9999px;
          padding: 12px 18px;
          font-family: 'Inter', inherit;
          font-size: 14px;
          font-weight: 400;
          letter-spacing: -0.01em;
          color: #0B3550;
          text-align: left;
          cursor: pointer;
          transition: all 0.2s;
        }
        .exp-btn strong {
          font-weight: 500;
        }
        .exp-btn:hover {
          background: #E3F3FB;
          border-color: rgba(92, 201, 214, 0.5);
          transform: translateY(-1px);
        }
        .exp-btn.active {
          background: linear-gradient(135deg, #1A6E96 0%, #0B3550 100%);
          border-color: #062238;
          color: #ffffff;
          box-shadow: 0 6px 16px rgba(11, 53, 80, 0.22);
        }
        .exp-btn.active .exp-sub {
          color: #BFEAF0;
        }
        .exp-pill-wrap {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .exp-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #F4FAFD;
          border: 1.5px solid rgba(26, 110, 150, 0.22);
          border-radius: 9999px;
          padding: 7px 14px;
          font-size: 13px;
          font-weight: 400;
          letter-spacing: -0.01em;
          color: #0B3550;
          cursor: pointer;
          transition: all 0.2s;
        }
        .exp-pill:hover {
          background: #E3F3FB;
          border-color: rgba(92, 201, 214, 0.5);
          transform: scale(1.02);
        }
        .exp-pill.active {
          background: linear-gradient(135deg, #3BA4D9, #1A6E96);
          border-color: #0B3550;
          color: #ffffff;
          box-shadow: 0 4px 12px rgba(26, 110, 150, 0.22);
        }
        .exp-submit-card {
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.97), rgba(227, 243, 251, 0.95));
          border: 2px solid rgba(92, 201, 214, 0.55);
          border-radius: 26px;
          padding: 32px 24px;
          text-align: center;
          box-shadow: 0 16px 40px rgba(11, 53, 80, 0.10);
        }
        .exp-btn-submit {
          width: 100%;
          background: linear-gradient(135deg, #3BA4D9 0%, #1A6E96 50%, #0B3550 100%);
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 16px 28px;
          font-size: 15px;
          font-weight: 500;
          font-family: 'Inter', inherit;
          letter-spacing: 0.06em;
          cursor: pointer;
          box-shadow: 0 10px 25px rgba(11, 53, 80, 0.28);
          transition: all 0.25s;
        }
        .exp-btn-submit:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 30px rgba(11, 53, 80, 0.38);
        }
        .exp-btn-submit:active {
          transform: translateY(1px);
        }
        .exp-btn-submit:disabled {
          opacity: 0.7;
          cursor: wait;
        }
        .exp-error {
          background: #fef2f2;
          border: 1px solid #f87171;
          color: #b91c1c;
          padding: 12px 18px;
          border-radius: 20px;
          font-size: 13.5px;
          font-weight: 400;
          margin-bottom: 20px;
          text-align: center;
        }
        .exp-success {
          background: #ffffff;
          border: 1px solid rgba(26, 110, 150, 0.25);
          border-radius: 26px;
          padding: 40px 24px;
          text-align: center;
          box-shadow: 0 20px 50px rgba(11, 53, 80, 0.12);
        }
      `}} />

      {/* Top Fixed Sticky Header */}
      <header className="exp-header">
        <div className="exp-header-inner">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span className="exp-brand">✦ One X Destiny</span>
            <span style={{
              fontSize: "11px",
              fontWeight: 500,
              color: "#0B3550",
              background: "#E3F3FB",
              padding: "2px 8px",
              borderRadius: "9999px",
              letterSpacing: "-0.01em"
            }}>
              {progressPercent}% Complete
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              onClick={toggleAudio}
              className={`exp-audio-btn ${isPlayingAudio ? "playing" : "muted"}`}
              title={isPlayingAudio ? "Ambient sound playing (click to pause)" : "Ambient sound paused (click to play)"}
              aria-label={isPlayingAudio ? "Mute ambient sound" : "Play ambient sound"}
            >
              <span>{isPlayingAudio ? "🔊" : "🔇"}</span>
            </button>
            <Link href="/" className="exp-back">← Back to Home</Link>
          </div>
        </div>
        <div className="exp-progress-bar">
          <div className="exp-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </header>

      <div className="exp-main">
        {submitted ? (
          /* ================= SUCCESS CELEBRATION & DESTINATION REVEAL VIEW ================= */
          <div className="exp-success" style={{
            background: "linear-gradient(180deg, #FFFFFF 0%, #F4FAFD 60%, #E3F3FB 100%)",
            border: "1px solid rgba(26, 110, 150, 0.28)",
            borderRadius: "28px",
            padding: "40px 16px 48px 16px",
            boxShadow: "0 24px 60px rgba(11, 53, 80, 0.12)",
          }}>
            {/* The Animated Destination Reveal Pass */}
            {revealedDestination && (
              <DestinationRevealPass
                destination={revealedDestination}
                userName={fullName}
              />
            )}

            {/* Archetype Reveal Section */}
            <div style={{
              maxWidth: "460px",
              margin: "36px auto 0 auto",
              background: "#FFFFFF",
              border: "1px solid rgba(26, 110, 150, 0.22)",
              borderRadius: "16px",
              padding: "20px 24px",
              textAlign: "center",
              boxShadow: "0 8px 24px rgba(11, 53, 80, 0.05)"
            }}>
              <div style={{ fontSize: "10.5px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.22em", color: "#1A6E96" }}>
                ✦ FOUNDING EXPLORER ARCHETYPE
              </div>
              <div style={{ fontSize: "20px", fontWeight: 600, color: "#062238", marginTop: "6px", letterSpacing: "-0.01em" }}>
                {archetype.title}
              </div>
              <div style={{ fontSize: "13.5px", color: "#4A6A80", marginTop: "4px", letterSpacing: "-0.01em", fontWeight: 400, lineHeight: 1.5 }}>
                {archetype.vibe}
              </div>
            </div>

            {/* Return to Home Action */}
            <div style={{ marginTop: "24px" }}>
              <Link href="/" className="exp-btn-submit" style={{ display: "inline-block", maxWidth: "300px", textDecoration: "none", boxSizing: "border-box", fontSize: "14px", padding: "14px 28px" }}>
                Return to Homepage →
              </Link>
            </div>
          </div>
        ) : (
          /* ================= FORM VIEW ================= */
          <form onSubmit={handleSubmit} noValidate>
            <div className="exp-hero">
              <div className="exp-hero-pill">✦ FOUNDING EXPLORER INVITATION ✦</div>
              <h1>Explorer Profile</h1>
              <p className="exp-hero-sub">Your Next Great Story Starts Here ✨</p>
              <p className="exp-hero-desc">
                We're building something exclusive for people who want more than ordinary trips.
                Tell us what makes you tick, and let's discover your explorer personality!
              </p>
            </div>

            {errorMessage && <div className="exp-error">⚠️ {errorMessage}</div>}

            {/* Q1: IDENTITY */}
            <div id="card-identity" className={`exp-card ${errors.fullName ? "exp-card-error" : ""}`}>
              <div className="exp-step-tag"><span className="num">1</span> IDENTITY</div>
              <h2>What should we call our next explorer? *</h2>
              <div style={{ marginTop: "14px" }}>
                <input
                  id="exp-fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => handleFullNameChange(e.target.value)}
                  onBlur={handleFullNameBlur}
                  placeholder="Your full name"
                  className={`exp-input ${errors.fullName ? "exp-input-error" : ""}`}
                />
                {errors.fullName && (
                  <div className="exp-field-error">
                    <span>⚠️</span>
                    <span>{errors.fullName}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Q2: GENDER */}
            <div id="card-gender" className={`exp-card ${errors.gender ? "exp-card-error" : ""}`}>
              <div className="exp-step-tag"><span className="num">2</span> GENDER</div>
              <h2>Gender</h2>
              <div className="exp-opt-grid exp-grid-3" style={{ marginTop: "14px" }}>
                {["Female", "Male", "Prefer not to say"].map((opt) => {
                  const selected = gender === opt;
                  return (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => {
                        setGender(opt);
                        setErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.gender;
                          return copy;
                        });
                      }}
                      className={`exp-btn ${selected ? "active" : ""}`}
                    >
                      <span>{selected ? "✓" : "○"} {opt}</span>
                    </button>
                  );
                })}
              </div>
              {errors.gender && (
                <div className="exp-selection-error">
                  <span>⚠️</span>
                  <span>{errors.gender}</span>
                </div>
              )}
            </div>

            {/* Q3: REACH */}
            <div id="card-reach" className={`exp-card ${(errors.email || errors.whatsapp) ? "exp-card-error" : ""}`}>
              <div className="exp-step-tag"><span className="num">3</span> INVITATION DISPATCH</div>
              <h2>Where can we reach you when adventure calls? *</h2>
              <p className="exp-card-desc">We respect your inbox—only true updates and invitations.</p>
              <div className="exp-input-grid exp-input-grid-2">
                <div>
                  <label className="exp-label">Email Address *</label>
                  <input
                    id="exp-email"
                    type="email"
                    value={email}
                    onChange={(e) => handleEmailChange(e.target.value)}
                    onBlur={handleEmailBlur}
                    placeholder="alex@example.com"
                    className={`exp-input ${errors.email ? "exp-input-error" : ""}`}
                  />
                  {errors.email && (
                    <div className="exp-field-error">
                      <span>⚠️</span>
                      <span>{errors.email}</span>
                    </div>
                  )}
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "6px" }}>
                    <label className="exp-label" style={{ marginBottom: 0 }}>Contact / WhatsApp Number *</label>
                    {isCheckingPhone && (
                      <span style={{ fontSize: "10.5px", color: "#1A6E96", fontWeight: 500, letterSpacing: "-0.01em" }}>
                        Checking availability...
                      </span>
                    )}
                  </div>
                  <input
                    id="exp-whatsapp"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => handleWhatsappChange(e.target.value)}
                    onBlur={handleWhatsappBlur}
                    placeholder="+91 98765 43210"
                    className={`exp-input ${(errors.whatsapp || phoneDuplicateError) ? "exp-input-error" : ""}`}
                  />
                  {(phoneDuplicateError || errors.whatsapp) && (
                    <div className="exp-field-error">
                      <span>⚠️</span>
                      <span>{phoneDuplicateError || errors.whatsapp}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Q4: ORIGIN */}
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">4</span> ORIGIN</div>
              <h2>When did your story begin?</h2>
              <p className="exp-card-desc">Date of birth</p>
              <div style={{ maxWidth: "300px" }}>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="exp-input"
                />
              </div>
            </div>

            {/* Q5: LIFE STAGE */}
            <div id="card-lifeChapter" className={`exp-card ${(errors.lifeChapter || errors.lifeChapterOther) ? "exp-card-error" : ""}`}>
              <div className="exp-step-tag"><span className="num">5</span> LIFE STAGE</div>
              <h2>Which chapter of life are you in?</h2>
              <div className="exp-opt-grid exp-grid-2" style={{ marginTop: "14px" }}>
                {LIFE_CHAPTERS.map((chap) => {
                  const selected = lifeChapter === chap.label;
                  return (
                    <button
                      type="button"
                      key={chap.id}
                      onClick={() => {
                        setLifeChapter(chap.label);
                        setErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.lifeChapter;
                          if (chap.label !== "Other") delete copy.lifeChapterOther;
                          return copy;
                        });
                      }}
                      className={`exp-btn ${selected ? "active" : ""}`}
                      style={chap.label === "Other" ? { gridColumn: "1 / -1" } : {}}
                    >
                      <span><strong>{chap.id}</strong> · {chap.label}</span>
                      <span style={{ fontSize: "18px" }}>{chap.icon}</span>
                    </button>
                  );
                })}
              </div>
              {errors.lifeChapter && (
                <div className="exp-selection-error">
                  <span>⚠️</span>
                  <span>{errors.lifeChapter}</span>
                </div>
              )}
              {lifeChapter === "Other" && (
                <div style={{ marginTop: "12px" }}>
                  <input
                    id="exp-lifeChapterOther"
                    type="text"
                    value={lifeChapterOther}
                    onChange={(e) => handleLifeChapterOtherChange(e.target.value)}
                    onBlur={handleLifeChapterOtherBlur}
                    placeholder="Tell us about your current chapter..."
                    className={`exp-input ${errors.lifeChapterOther ? "exp-input-error" : ""}`}
                  />
                  {errors.lifeChapterOther && (
                    <div className="exp-field-error">
                      <span>⚠️</span>
                      <span>{errors.lifeChapterOther}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Q6: BUCKET LIST */}
            <div id="card-wishlist" className={`exp-card ${errors.wishlistDestinations ? "exp-card-error" : ""}`}>
              <div className="exp-step-tag"><span className="num">6</span> BUCKET LIST</div>
              <h2>Tourist destination wishlist</h2>
              <p className="exp-card-desc">Which of these sanctuaries are calling you? Select all that apply.</p>
              <div className="exp-opt-grid exp-grid-2">
                {WISHLIST_DESTINATIONS.map((dest) => {
                  const selected = wishlistDestinations.includes(dest.name);
                  return (
                    <button
                      type="button"
                      key={dest.name}
                      onClick={() => {
                        toggleMulti(dest.name, wishlistDestinations, setWishlistDestinations);
                        setErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.wishlistDestinations;
                          return copy;
                        });
                      }}
                      className={`exp-btn ${selected ? "active" : ""}`}
                    >
                      <div>
                        <div>{selected ? "☑" : "☐"} <strong>{dest.name}</strong></div>
                        <div className="exp-sub" style={{ fontSize: "11px", marginTop: "2px" }}>{dest.tag}</div>
                      </div>
                      <span style={{ fontSize: "18px" }}>{dest.icon}</span>
                    </button>
                  );
                })}
              </div>
              {errors.wishlistDestinations && (
                <div className="exp-selection-error">
                  <span>⚠️</span>
                  <span>{errors.wishlistDestinations}</span>
                </div>
              )}
            </div>

            {/* Q7: INTERESTS */}
            <div id="card-interests" className={`exp-card ${errors.interests ? "exp-card-error" : ""}`}>
              <div className="exp-step-tag"><span className="num">7</span> INTERESTS & VIBES</div>
              <h2>Interests & Travel Vibes</h2>
              <p className="exp-card-desc">What sparks your wanderlust the most? Select all that apply.</p>
              <div className="exp-pill-wrap">
                {INTERESTS.map((item) => {
                  const selected = interests.includes(item.name);
                  return (
                    <button
                      type="button"
                      key={item.name}
                      onClick={() => {
                        toggleMulti(item.name, interests, setInterests);
                        setErrors((prev) => {
                          const copy = { ...prev };
                          delete copy.interests;
                          return copy;
                        });
                      }}
                      className={`exp-pill ${selected ? "active" : ""}`}
                    >
                      <span>{item.icon}</span>
                      <span>{item.name}</span>
                      {selected && <span style={{ fontSize: "11px" }}>✓</span>}
                    </button>
                  );
                })}
              </div>
              {errors.interests && (
                <div className="exp-selection-error">
                  <span>⚠️</span>
                  <span>{errors.interests}</span>
                </div>
              )}
            </div>

            {/* SPECIAL NOTES */}
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">✦</span> YOUR VISION</div>
              <h2>Any secret wishlist or travel dreams you'd like us to know?</h2>
              <div style={{ marginTop: "12px" }}>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tell us what makes a journey unforgettable for you..."
                  className="exp-input"
                  style={{ resize: "vertical" }}
                />
              </div>
            </div>

            {/* SUBMIT BUTTON */}
            <div className="exp-submit-card">
              <ConsentCheck className="mb-4" />
              <button
                id="exp-submit-btn"
                type="submit"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="exp-btn-submit"
              >
                {isSubmitting ? "Dispatching Profile to Founding Team..." : "REQUEST PRIVATE INVITATION & CLAIM ACCESS ✨"}
              </button>
              <p style={{ marginTop: "12px", fontSize: "12px", color: "#4A6A80", fontWeight: 400, letterSpacing: "-0.01em" }}>
                🔒 Your response is strictly confidential. Only curated invitations will be sent.
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
