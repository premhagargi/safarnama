"use client";

import React, { useState, useMemo } from "react";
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

    if (!fullName.trim()) {
      setErrorMessage("Please share your name so we know who to invite!");
      window.scrollTo({ top: 200, behavior: "smooth" });
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please provide a valid email address so we can reach you.");
      window.scrollTo({ top: 300, behavior: "smooth" });
      return;
    }
    if (!whatsapp.trim()) {
      setErrorMessage("Please provide your WhatsApp / contact number for VIP invitations.");
      window.scrollTo({ top: 300, behavior: "smooth" });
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
          position: sticky;
          top: 0;
          z-index: 50;
          background: rgba(255, 255, 255, 0.9);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border-bottom: 1px solid rgba(251, 113, 133, 0.3);
        }
        .exp-header-inner {
          max-width: 780px;
          margin: 0 auto;
          padding: 12px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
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
        .exp-progress-bar {
          width: 100%;
          height: 5px;
          background: #fce7f3;
        }
        .exp-progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #f43f5e, #e11d48);
          transition: width 0.4s ease;
        }
        .exp-main {
          max-width: 760px;
          margin: 0 auto;
          padding: 36px 20px 20px 20px;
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

      {/* Top Header */}
      <header className="exp-header">
        <div className="exp-header-inner">
          <span className="exp-brand">✦ ONEX DESTINY</span>
          <Link href="/" className="exp-back">← Back to Home</Link>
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

            <p style={{ fontSize: "14.5px", color: "#701a75", maxWidth: "520px", margin: "0 auto", lineHeight: "1.6" }}>
              Your Explorer Blueprint has been officially recorded. Our founding team has received your submission and will be in touch with your private invitation.
            </p>

            {/* Boarding Pass Ticket */}
            <div style={{
              maxWidth: "420px",
              margin: "24px auto",
              border: "2px dashed #f472b6",
              borderRadius: "18px",
              background: "#fff5f7",
              padding: "20px",
              textAlign: "left"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #fecdd3", paddingBottom: "10px", fontSize: "11px", fontWeight: 800, color: "#e11d48" }}>
                <span>ONEX DESTINY PASS</span>
                <span style={{ background: "#e11d48", color: "#fff", padding: "2px 8px", borderRadius: "4px" }}>PRIORITY VIP</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "14px", fontSize: "12px" }}>
                <div>
                  <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: "#9d174d" }}>Explorer</div>
                  <div style={{ fontWeight: 700, color: "#4c0519", marginTop: "2px" }}>{fullName}</div>
                </div>
                <div>
                  <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: "#9d174d" }}>Pass ID</div>
                  <div style={{ fontWeight: 700, color: "#4c0519", marginTop: "2px" }}>{submissionId}</div>
                </div>
                <div>
                  <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: "#9d174d" }}>Primary Reach</div>
                  <div style={{ fontWeight: 700, color: "#4c0519", marginTop: "2px" }}>{email}</div>
                </div>
                <div>
                  <div style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: "#9d174d" }}>Status</div>
                  <div style={{ fontWeight: 700, color: "#059669", marginTop: "2px" }}>● Confirmed</div>
                </div>
              </div>
            </div>

            {/* What Happens Next */}
            <div style={{
              maxWidth: "480px",
              margin: "20px auto",
              background: "#fff8fa",
              border: "1px solid #fbcfe8",
              borderRadius: "18px",
              padding: "18px",
              textAlign: "left",
              fontSize: "12.5px"
            }}>
              <div style={{ fontWeight: 800, textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.5px", color: "#881337", borderBottom: "1px solid #fce7f3", paddingBottom: "6px", marginBottom: "12px" }}>
                What Happens Next
              </div>
              <div style={{ display: "flex", gap: "10px", marginBottom: "10px" }}>
                <span style={{ background: "#d1fae5", color: "#065f46", fontWeight: 800, borderRadius: "50%", width: "20px", height: "20px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", flexShrink: 0 }}>✓</span>
                <div>
                  <strong style={{ color: "#4c0519" }}>1. Blueprint Logged</strong>
                  <div style={{ color: "#9d174d", fontSize: "11.5px" }}>Your profile and preferences are confirmed with the founding team.</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px", marginBottom: "10px" }}>
                <span style={{ background: "#ffe4e6", color: "#be185d", fontWeight: 800, borderRadius: "50%", width: "20px", height: "20px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", flexShrink: 0 }}>2</span>
                <div>
                  <strong style={{ color: "#4c0519" }}>2. Curator Matching</strong>
                  <div style={{ color: "#9d174d", fontSize: "11.5px" }}>Expedition designers map your profile to unreleased itineraries.</div>
                </div>
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <span style={{ background: "#fce7f3", color: "#9d174d", fontWeight: 800, borderRadius: "50%", width: "20px", height: "20px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", flexShrink: 0 }}>3</span>
                <div>
                  <strong style={{ color: "#4c0519" }}>3. Private Priority Invitation</strong>
                  <div style={{ color: "#9d174d", fontSize: "11.5px" }}>Direct access dispatched to your WhatsApp and email.</div>
                </div>
              </div>
            </div>

            {/* Share / Companion */}
            <div style={{
              maxWidth: "480px",
              margin: "18px auto",
              background: "#fff1f2",
              border: "1px dashed #f472b6",
              borderRadius: "18px",
              padding: "16px",
              textAlign: "center"
            }}>
              <div style={{ fontSize: "12.5px", fontWeight: 800, color: "#881337" }}>Traveling with someone special?</div>
              <div style={{ fontSize: "11.5px", color: "#9d174d", marginTop: "2px" }}>Share private access before invitations close.</div>
              <div style={{ marginTop: "12px", display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText("https://onexdestiny.com/explorer-profile/");
                    setCopied(true);
                    setTimeout(() => setCopied(false), 3000);
                  }}
                  style={{
                    background: "#fff",
                    border: "1px solid #fbcfe8",
                    borderRadius: "9999px",
                    padding: "7px 16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#881337",
                    cursor: "pointer"
                  }}
                >
                  {copied ? "Link Copied! 📋" : "Copy Invitation Link 🔗"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    "Hey! I just unlocked my Explorer Profile for ONEX DESTINY's founding cohort. Join before spots close: https://onexdestiny.com/explorer-profile/"
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: "#059669",
                    color: "#fff",
                    borderRadius: "9999px",
                    padding: "7px 16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    textDecoration: "none"
                  }}
                >
                  Share on WhatsApp 💬
                </a>
              </div>
            </div>

            <div style={{ marginTop: "24px" }}>
              <Link href="/" className="exp-btn-submit" style={{ display: "inline-block", maxWidth: "320px", textDecoration: "none", boxSizing: "border-box" }}>
                Return to Homepage →
              </Link>
            </div>
          </div>
        ) : (
          /* ================= FORM VIEW ================= */
          <form onSubmit={handleSubmit}>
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
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">1</span> IDENTITY</div>
              <h2>What should we call our next explorer? *</h2>
              <div style={{ marginTop: "14px" }}>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="exp-input"
                />
              </div>
            </div>

            {/* Q2: GENDER */}
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">2</span> GENDER</div>
              <h2>Gender</h2>
              <div className="exp-opt-grid exp-grid-3" style={{ marginTop: "14px" }}>
                {["Female", "Male", "Prefer not to say"].map((opt) => {
                  const selected = gender === opt;
                  return (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => setGender(opt)}
                      className={`exp-btn ${selected ? "active" : ""}`}
                    >
                      <span>{selected ? "✓" : "○"} {opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Q3: REACH */}
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">3</span> INVITATION DISPATCH</div>
              <h2>Where can we reach you when adventure calls? *</h2>
              <p className="exp-card-desc">We respect your inbox—only true updates and invitations.</p>
              <div className="exp-input-grid exp-input-grid-2">
                <div>
                  <label className="exp-label">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@example.com"
                    className="exp-input"
                  />
                </div>
                <div>
                  <label className="exp-label">Contact / WhatsApp Number *</label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="exp-input"
                  />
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
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">5</span> LIFE STAGE</div>
              <h2>Which chapter of life are you in?</h2>
              <div className="exp-opt-grid exp-grid-2" style={{ marginTop: "14px" }}>
                {LIFE_CHAPTERS.map((chap) => {
                  const selected = lifeChapter === chap.label;
                  return (
                    <button
                      type="button"
                      key={chap.id}
                      onClick={() => setLifeChapter(chap.label)}
                      className={`exp-btn ${selected ? "active" : ""}`}
                      style={chap.label === "Other" ? { gridColumn: "1 / -1" } : {}}
                    >
                      <span><strong>{chap.id}</strong> · {chap.label}</span>
                      <span style={{ fontSize: "18px" }}>{chap.icon}</span>
                    </button>
                  );
                })}
              </div>
              {lifeChapter === "Other" && (
                <div style={{ marginTop: "12px" }}>
                  <input
                    type="text"
                    value={lifeChapterOther}
                    onChange={(e) => setLifeChapterOther(e.target.value)}
                    placeholder="Tell us about your current chapter..."
                    className="exp-input"
                  />
                </div>
              )}
            </div>

            {/* Q6: HORIZONS */}
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">6</span> HORIZONS</div>
              <h2>If the world were yours to explore, where would you disappear to?</h2>
              <div className="exp-opt-grid" style={{ marginTop: "14px" }}>
                {DREAM_DESTINATIONS.map((dest) => {
                  const selected = dreamDestination === dest.label;
                  return (
                    <button
                      type="button"
                      key={dest.id}
                      onClick={() => setDreamDestination(dest.label)}
                      className={`exp-btn ${selected ? "active" : ""}`}
                    >
                      <div>
                        <div><strong>{dest.id}</strong> · {dest.label}</div>
                        <div className="exp-sub" style={{ fontSize: "11.5px", marginTop: "2px" }}>{dest.location}</div>
                      </div>
                      <span style={{ fontSize: "20px" }}>{dest.icon}</span>
                    </button>
                  );
                })}
              </div>
              {dreamDestination === "Custom dream destination" && (
                <div style={{ marginTop: "12px" }}>
                  <input
                    type="text"
                    value={dreamDestinationCustom}
                    onChange={(e) => setDreamDestinationCustom(e.target.value)}
                    placeholder="Where is your heart's secret destination?"
                    className="exp-input"
                  />
                </div>
              )}
            </div>

            {/* Q7: BUCKET LIST */}
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">7</span> BUCKET LIST</div>
              <h2>Tourist destination wishlist</h2>
              <p className="exp-card-desc">Which of these sanctuaries are calling you? Select all that apply.</p>
              <div className="exp-opt-grid exp-grid-2">
                {WISHLIST_DESTINATIONS.map((dest) => {
                  const selected = wishlistDestinations.includes(dest.name);
                  return (
                    <button
                      type="button"
                      key={dest.name}
                      onClick={() => toggleMulti(dest.name, wishlistDestinations, setWishlistDestinations)}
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
            </div>

            {/* Q8: INTERESTS */}
            <div className="exp-card">
              <div className="exp-step-tag"><span className="num">8</span> INTERESTS & VIBES</div>
              <h2>Interests & Travel Vibes</h2>
              <p className="exp-card-desc">What sparks your wanderlust the most? Select all that apply.</p>
              <div className="exp-pill-wrap">
                {INTERESTS.map((item) => {
                  const selected = interests.includes(item.name);
                  return (
                    <button
                      type="button"
                      key={item.name}
                      onClick={() => toggleMulti(item.name, interests, setInterests)}
                      className={`exp-pill ${selected ? "active" : ""}`}
                    >
                      <span>{item.icon}</span>
                      <span>{item.name}</span>
                      {selected && <span style={{ fontSize: "11px" }}>✓</span>}
                    </button>
                  );
                })}
              </div>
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
                {isSubmitting ? "Dispatching Profile to Founding Team..." : "SUBMIT EXPLORER PROFILE & CLAIM ACCESS ✨"}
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
