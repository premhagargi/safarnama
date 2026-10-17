"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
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
  const [errorMessage, setErrorMessage] = useState("");
  const [copied, setCopied] = useState(false);

  // Background Ambient Audio (suppressed volume)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  useEffect(() => {
    const audio = new Audio("/audio/form-ambient.mpeg");
    audio.loop = true;
    audio.volume = 0.18; // Suppressed ambient level so it doesn't get loud or intrusive
    audio.preload = "auto";
    audioRef.current = audio;

    const events = [
      "mousemove",
      "pointermove",
      "pointerdown",
      "mousedown",
      "touchstart",
      "wheel",
      "scroll",
      "keydown",
      "click",
      "focus"
    ];

    const playAudio = () => {
      if (!audio.paused) return;
      audio.play()
        .then(() => {
          setIsPlayingAudio(true);
          cleanupListeners();
        })
        .catch(() => {
          // Autoplay restricted until first interaction gesture
        });
    };

    const cleanupListeners = () => {
      events.forEach((ev) => window.removeEventListener(ev, playAudio));
    };

    // 1. Immediately attempt playback on page entry
    playAudio();

    // 2. Unlock immediately on any cursor movement, touch, or scroll on page entry
    events.forEach((ev) => {
      window.addEventListener(ev, playAudio, { passive: true });
    });

    return () => {
      cleanupListeners();
      audio.pause();
      audio.src = "";
    };
  }, []);

  const toggleAudio = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.volume = 0.18;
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
    if (touched.whatsapp) {
      const err = validateWhatsapp(val);
      setErrors((prev) => ({ ...prev, whatsapp: err || undefined }));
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

  const handleWhatsappBlur = () => {
    setTouched((prev) => ({ ...prev, whatsapp: true }));
    const err = validateWhatsapp(whatsapp);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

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
      const res = await fetch("/api/explorer-profile/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (res.ok && json.success) {
        const passId = "EXP-" + Math.floor(100000 + Math.random() * 900000);
        setSubmissionId(passId);
        setSubmitted(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        setErrorMessage(json.error || "Unable to send your profile. Please check your network and retry.");
      }
    } catch (err: any) {
      console.error("Submission error:", err);
      setErrorMessage("Network connection interrupted. Please try clicking submit again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="exp-wrapper">
      <style dangerouslySetInnerHTML={{ __html: `
        .exp-wrapper {
          min-height: 100vh;
          background: linear-gradient(180deg, #FFF5F7 0%, #FFE4EC 45%, #FFF0F5 100%);
          font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          color: #374151;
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
          background: rgba(255, 255, 255, 0.95);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(251, 113, 133, 0.35);
          box-shadow: 0 4px 20px rgba(225, 29, 72, 0.08);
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
          font-weight: 900;
          font-size: 13px;
          letter-spacing: 2px;
          color: #e11d48;
          text-transform: uppercase;
        }
        .exp-back {
          text-decoration: none;
          color: #881337;
          background: #fff1f2;
          border: 1px solid #fbcfe8;
          padding: 6px 14px;
          border-radius: 9999px;
          font-size: 12px;
          font-weight: 700;
          transition: all 0.2s;
        }
        .exp-back:hover {
          background: #fce7f3;
          border-color: #f472b6;
        }
        .exp-audio-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #fff1f2;
          border: 1px solid #fecdd3;
          color: #e11d48;
          padding: 5px 12px;
          border-radius: 9999px;
          font-size: 11.5px;
          font-weight: 700;
          font-family: inherit;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .exp-audio-btn:hover {
          background: #ffe4e6;
          border-color: #f472b6;
          transform: translateY(-1px);
        }
        .exp-audio-btn.muted {
          color: #9ca3af;
          background: #f9fafb;
          border-color: #e5e7eb;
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
          background: #e11d48;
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
          height: 6px;
          background: #fce7f3;
        }
        .exp-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #f43f5e, #e11d48, #be185d);
          box-shadow: 0 0 8px rgba(225, 29, 72, 0.4);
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
          border: 1px solid rgba(244, 114, 182, 0.5);
          padding: 5px 16px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.5px;
          color: #e11d48;
          text-transform: uppercase;
          margin-bottom: 14px;
        }
        .exp-hero h1 {
          font-family: 'Cormorant Garamond', Georgia, serif;
          font-size: clamp(34px, 5.5vw, 50px);
          font-weight: 700;
          color: #4c0519;
          line-height: 1.1;
          margin-bottom: 8px;
        }
        .exp-hero-sub {
          font-size: clamp(17px, 3vw, 22px);
          font-weight: 700;
          color: #e11d48;
          margin-bottom: 12px;
        }
        .exp-hero-desc {
          font-size: 15px;
          color: #701a75;
          max-width: 580px;
          margin: 0 auto;
          line-height: 1.6;
        }
        .exp-card {
          background: rgba(255, 255, 255, 0.92);
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
          border: 1.5px solid rgba(251, 113, 133, 0.35);
          border-radius: 24px;
          padding: 26px;
          margin-bottom: 24px;
          box-shadow: 0 10px 30px -10px rgba(244, 63, 94, 0.08);
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .exp-card:hover {
          border-color: rgba(244, 114, 182, 0.6);
          box-shadow: 0 14px 34px -10px rgba(244, 63, 94, 0.12);
        }
        .exp-step-tag {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 800;
          color: #e11d48;
          text-transform: uppercase;
          letter-spacing: 1px;
          margin-bottom: 6px;
        }
        .exp-step-tag .num {
          width: 18px;
          height: 18px;
          background: #ffe4e6;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
        }
        .exp-card h2 {
          font-size: 19px;
          font-weight: 800;
          color: #4c0519;
          margin-bottom: 4px;
        }
        .exp-card-desc {
          font-size: 12px;
          color: #9d174d;
          margin-bottom: 16px;
          font-weight: 500;
        }
        .exp-input {
          width: 100%;
          background: #fff8fa;
          border: 1.5px solid #fecdd3;
          border-radius: 14px;
          padding: 13px 18px;
          font-size: 15px;
          font-family: inherit;
          font-weight: 600;
          color: #4c0519;
          transition: all 0.2s;
          box-sizing: border-box;
        }
        .exp-input:focus {
          outline: none;
          background: #ffffff;
          border-color: #e11d48;
          box-shadow: 0 0 0 4px rgba(225, 29, 72, 0.15);
        }
        .exp-input.exp-input-error {
          border-color: #ef4444 !important;
          background: #fff8f8 !important;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.18) !important;
        }
        .exp-input.exp-input-error:focus {
          border-color: #dc2626 !important;
          box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.25) !important;
        }
        .exp-field-error {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 6px;
          font-size: 12px;
          font-weight: 700;
          color: #dc2626;
          animation: expFadeIn 0.2s ease-in-out;
        }
        .exp-card.exp-card-error {
          border-color: #ef4444 !important;
          box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.18), 0 10px 30px -10px rgba(239, 68, 68, 0.15) !important;
        }
        .exp-selection-error {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 12px;
          padding: 8px 14px;
          background: #fff1f2;
          border: 1px solid #fecdd3;
          border-radius: 12px;
          font-size: 12.5px;
          font-weight: 700;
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
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: #881337;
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
          background: #fff8fa;
          border: 1.5px solid #fbcfe8;
          border-radius: 14px;
          padding: 13px 16px;
          font-family: inherit;
          font-size: 14px;
          font-weight: 700;
          color: #881337;
          text-align: left;
          cursor: pointer;
          transition: all 0.2s;
        }
        .exp-btn:hover {
          background: #fff0f5;
          border-color: #f472b6;
          transform: translateY(-1px);
        }
        .exp-btn.active {
          background: linear-gradient(135deg, #f43f5e 0%, #e11d48 100%);
          border-color: #be185d;
          color: #ffffff;
          box-shadow: 0 6px 16px rgba(225, 29, 72, 0.25);
        }
        .exp-btn.active .exp-sub {
          color: #ffe4e6;
        }
        .exp-pill-wrap {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
        }
        .exp-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #fff8fa;
          border: 1.5px solid #fbcfe8;
          border-radius: 9999px;
          padding: 8px 16px;
          font-size: 13px;
          font-weight: 700;
          color: #881337;
          cursor: pointer;
          transition: all 0.2s;
        }
        .exp-pill:hover {
          background: #fff0f5;
          border-color: #f472b6;
          transform: scale(1.02);
        }
        .exp-pill.active {
          background: linear-gradient(135deg, #f43f5e, #e11d48);
          border-color: #be185d;
          color: #ffffff;
          box-shadow: 0 4px 12px rgba(225, 29, 72, 0.2);
        }
        .exp-submit-card {
          background: linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(255, 241, 245, 0.95));
          border: 2px solid #f472b6;
          border-radius: 28px;
          padding: 32px 24px;
          text-align: center;
          box-shadow: 0 16px 40px rgba(225, 29, 72, 0.12);
        }
        .exp-btn-submit {
          width: 100%;
          background: linear-gradient(135deg, #ff3366 0%, #e11d48 50%, #be185d 100%);
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 16px 28px;
          font-size: 16px;
          font-weight: 900;
          font-family: inherit;
          cursor: pointer;
          box-shadow: 0 10px 25px rgba(225, 29, 72, 0.35);
          transition: all 0.25s;
        }
        .exp-btn-submit:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 30px rgba(225, 29, 72, 0.45);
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
          border-radius: 12px;
          font-size: 13.5px;
          font-weight: 700;
          margin-bottom: 20px;
          text-align: center;
        }
        .exp-success {
          background: #ffffff;
          border: 1px solid #fbcfe8;
          border-radius: 28px;
          padding: 40px 24px;
          text-align: center;
          box-shadow: 0 20px 50px rgba(244, 63, 94, 0.15);
        }
      `}} />

      {/* Top Fixed Sticky Header */}
      <header className="exp-header">
        <div className="exp-header-inner">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span className="exp-brand">✦ ONE-X-DESTINY</span>
            <span style={{
              fontSize: "11px",
              fontWeight: 800,
              color: "#e11d48",
              background: "#ffe4e6",
              padding: "2px 8px",
              borderRadius: "9999px"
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
              <span>{isPlayingAudio ? "Ambience" : "Muted"}</span>
              {isPlayingAudio && (
                <span className="exp-sound-waves" aria-hidden="true">
                  <span className="exp-wave-bar w1"></span>
                  <span className="exp-wave-bar w2"></span>
                  <span className="exp-wave-bar w3"></span>
                </span>
              )}
            </button>
            <Link href="/" className="exp-back">← Back to Home</Link>
          </div>
        </div>
        <div className="exp-progress-bar">
          <div className="exp-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </header>

      <main className="exp-main">
        {submitted ? (
          /* ================= SUCCESS CELEBRATION VIEW ================= */
          <div className="exp-success">
            <div style={{ fontSize: "54px", marginBottom: "14px" }}>🎉</div>
            <div style={{
              display: "inline-block",
              background: "#ffe4e6",
              color: "#e11d48",
              padding: "4px 16px",
              borderRadius: "9999px",
              fontSize: "11px",
              fontWeight: 900,
              letterSpacing: "1.5px",
              textTransform: "uppercase",
              marginBottom: "12px"
            }}>
              ✦ APPLICATION CONFIRMED ✦
            </div>

            <h1 style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontSize: "36px", color: "#4c0519", marginBottom: "8px" }}>
              Welcome to the Inner Circle, {fullName || "Explorer"}! ✨
            </h1>

            {/* Archetype Reveal */}
            <div style={{
              maxWidth: "480px",
              margin: "20px auto",
              background: "#fff1f2",
              border: "1px solid #fecdd3",
              borderRadius: "18px",
              padding: "16px",
              textAlign: "center"
            }}>
              <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1.5px", color: "#f43f5e" }}>
                YOUR EXPLORER ARCHETYPE
              </div>
              <div style={{ fontSize: "20px", fontWeight: 900, color: "#881337", marginTop: "4px" }}>
                {archetype.title}
              </div>
              <div style={{ fontSize: "13px", color: "#9d174d", marginTop: "4px" }}>
                {archetype.vibe}
              </div>
            </div>

            {/* Return to Home Action */}
            <div style={{ marginTop: "28px" }}>
              <Link href="/" className="exp-btn-submit" style={{ display: "inline-block", maxWidth: "320px", textDecoration: "none", boxSizing: "border-box" }}>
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
                  <label className="exp-label">Contact / WhatsApp Number *</label>
                  <input
                    id="exp-whatsapp"
                    type="tel"
                    value={whatsapp}
                    onChange={(e) => handleWhatsappChange(e.target.value)}
                    onBlur={handleWhatsappBlur}
                    placeholder="+91 98765 43210"
                    className={`exp-input ${errors.whatsapp ? "exp-input-error" : ""}`}
                  />
                  {errors.whatsapp && (
                    <div className="exp-field-error">
                      <span>⚠️</span>
                      <span>{errors.whatsapp}</span>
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
              <button
                type="submit"
                disabled={isSubmitting}
                className="exp-btn-submit"
              >
                {isSubmitting ? "Dispatching Profile to Founding Team..." : "REQUEST PRIVATE INVITATION & CLAIM ACCESS ✨"}
              </button>
              <p style={{ marginTop: "12px", fontSize: "12px", color: "#9d174d", fontWeight: 500 }}>
                🔒 Your response is strictly confidential. Only curated invitations will be sent.
              </p>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
