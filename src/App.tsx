import { useEffect, useRef, useState } from "react";
import "./App.css";

type ToastState = { show: boolean; text: string; x: number; y: number };

const SOLO_IDS = ["about", "experience", "projects", "skills"];

function BackArrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const snakeWrapRef = useRef<HTMLDivElement>(null);
  const snakeSvgRef = useRef<SVGSVGElement>(null);
  const snakePathRef = useRef<SVGPathElement>(null);
  const snakeHeadRef = useRef<SVGGElement>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState("");
  const [solo, setSolo] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const [transitioning, setTransitioning] = useState(false);
  const [toast, setToast] = useState<ToastState>({ show: false, text: "", x: 0, y: 0 });
  const [downloading, setDownloading] = useState(false);

  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    function syncNavHeight() {
      if (navRef.current) {
        document.documentElement.style.setProperty("--nav-h", navRef.current.offsetHeight + "px");
      }
    }
    syncNavHeight();
    window.addEventListener("resize", syncNavHeight);
    window.addEventListener("load", syncNavHeight);
    return () => {
      window.removeEventListener("resize", syncNavHeight);
      window.removeEventListener("load", syncNavHeight);
    };
  }, [menuOpen, solo.open]);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 40);
    }
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const sections = root.querySelectorAll<HTMLElement>("section:not(.hero)");
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const navSections = SOLO_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    const navObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveNav("#" + entry.target.id);
          }
        });
      },
      { threshold: 0.4, rootMargin: "-80px 0px -50% 0px" }
    );
    navSections.forEach((s) => navObs.observe(s));
    return () => navObs.disconnect();
  }, []);

  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (glowRef.current) {
        glowRef.current.style.setProperty("--gx", e.clientX + "px");
        glowRef.current.style.setProperty("--gy", e.clientY + "px");
      }
    }
    document.addEventListener("mousemove", onMove);
    return () => document.removeEventListener("mousemove", onMove);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const statNums = root.querySelectorAll<HTMLElement>(".stat-num");
    const statObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          const raw = el.textContent?.trim() || "";
          const match = raw.match(/^(\d+)(\+?)$/);
          statObs.unobserve(el);
          if (!match) return;
          const target = parseInt(match[1], 10);
          const suffix = match[2];
          let cur = 0;
          const steps = 30;
          const inc = target / steps;
          const timer = window.setInterval(() => {
            cur += inc;
            if (cur >= target) {
              el.textContent = target + suffix;
              clearInterval(timer);
            } else {
              el.textContent = Math.floor(cur) + suffix;
            }
          }, 35);
        });
      },
      { threshold: 0.6 }
    );
    statNums.forEach((el) => statObs.observe(el));
    return () => statObs.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let W = 0;
    let H = 0;
    let nodes: { x: number; y: number; vx: number; vy: number; r: number }[] = [];
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;

    function resize() {
      W = canvas!.width = window.innerWidth;
      H = canvas!.height = document.documentElement.scrollHeight;
      const count = Math.min(80, Math.floor((W * H) / 24000));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        r: Math.random() * 1.5 + 0.6,
      }));
    }

    function draw() {
      ctx!.clearRect(0, 0, W, H);
      for (const n of nodes) {
        if (!reduceMotion) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > W) n.vx *= -1;
          if (n.y < 0 || n.y > H) n.vy *= -1;
        }
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx!.fillStyle = "rgba(255,36,54,0.55)";
        ctx!.fill();
      }
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 125) {
            ctx!.beginPath();
            ctx!.moveTo(a.x, a.y);
            ctx!.lineTo(b.x, b.y);
            ctx!.strokeStyle = `rgba(255,36,54,${0.12 * (1 - dist / 125)})`;
            ctx!.lineWidth = 1;
            ctx!.stroke();
          }
        }
      }
      if (!reduceMotion) raf = requestAnimationFrame(draw);
    }

    resize();
    draw();
    window.addEventListener("resize", resize);
    if (reduceMotion) window.addEventListener("resize", draw);

    return () => {
      window.removeEventListener("resize", resize);
      if (reduceMotion) window.removeEventListener("resize", draw);
      cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const wrap = snakeWrapRef.current;
    const svg = snakeSvgRef.current;
    const path = snakePathRef.current;
    const head = snakeHeadRef.current;
    if (!wrap || !svg || !path || !head) return;

    const W = 100;
    const amplitude = 38;
    const cx = 50;
    const wavelength = 320;
    let docH = 0;
    let totalLen = 0;
    let ticking = false;

    function xAt(y: number) {
      return cx + amplitude * Math.sin((y / wavelength) * Math.PI * 2);
    }

    function buildPath() {
      wrap!.style.height = "0px";
      const newH = document.documentElement.scrollHeight;
      if (Math.abs(newH - docH) < 4) {
        wrap!.style.height = docH + "px";
        return;
      }
      docH = newH;
      wrap!.style.height = docH + "px";
      svg!.setAttribute("viewBox", `0 0 ${W} ${docH}`);
      let d = `M ${cx} 0`;
      const step = 16;
      for (let y = step; y <= docH; y += step) {
        d += ` L ${xAt(y).toFixed(2)} ${y}`;
      }
      d += ` L ${xAt(docH).toFixed(2)} ${docH}`;
      path!.setAttribute("d", d);
      totalLen = path!.getTotalLength();
      path!.style.strokeDasharray = String(totalLen);
    }

    function render() {
      const targetY = Math.min(window.scrollY + window.innerHeight * 0.5, docH);
      const revealRatio = docH ? targetY / docH : 0;
      path!.style.strokeDashoffset = String(totalLen * (1 - revealRatio));
      const x = xAt(targetY);
      const dx = amplitude * ((2 * Math.PI) / wavelength) * Math.cos((targetY / wavelength) * Math.PI * 2);
      const angle = Math.atan2(1, dx) * (180 / Math.PI);
      head!.style.transform = `translate(${x}px, ${targetY}px) rotate(${angle}deg)`;
      ticking = false;
    }

    function onScroll() {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(render);
      }
    }

    buildPath();
    render();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => {
      buildPath();
      render();
    });
    const t1 = window.setTimeout(() => {
      buildPath();
      render();
    }, 400);
    const t2 = window.setTimeout(() => {
      buildPath();
      render();
    }, 1200);

    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("solo-view", solo.open);
  }, [solo.open]);

  useEffect(() => {
    document.body.classList.toggle("page-transitioning", transitioning);
  }, [transitioning]);

  function openSolo(id: string) {
    setTransitioning(true);
    window.setTimeout(() => {
      setSolo({ open: true, id });
      window.scrollTo(0, 0);
      window.setTimeout(() => setTransitioning(false), 20);
    }, 220);
  }

  function closeSolo() {
    if (!solo.open) return;
    setTransitioning(true);
    window.setTimeout(() => {
      setSolo({ open: false, id: null });
      window.scrollTo(0, 0);
      window.setTimeout(() => setTransitioning(false), 20);
    }, 220);
  }

  function handleNavClick(id: string) {
    setMenuOpen(false);
    openSolo(id);
  }

  function handleCopy(e: React.MouseEvent<HTMLAnchorElement>) {
    const value = e.currentTarget.textContent?.trim() || "";
    if (navigator.clipboard) {
      navigator.clipboard.writeText(value).catch(() => { });
    }
    const rect = e.currentTarget.getBoundingClientRect();
    window.clearTimeout(toastTimer.current);
    setToast({ show: true, text: "Copied: " + value, x: rect.left + rect.width / 2, y: rect.top });
    toastTimer.current = window.setTimeout(() => setToast((t) => ({ ...t, show: false })), 2200);
  }

  function handleResumeDownload() {
    setDownloading(true);
    window.setTimeout(() => setDownloading(false), 1600);
  }

  function backToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const navLinkClass = (id: string) => (activeNav === "#" + id ? "active" : "");

  return (
    <div className="site" ref={rootRef}>
      <canvas id="bg-canvas" ref={canvasRef} />
      <div className="glow-cursor" ref={glowRef} />
      <div className="vignette" />

      <style>{`
        html, body, #root {
          width: 100%;
          max-width: 100%;
          margin: 0;
          padding: 0;
          overflow-x: hidden !important;
        }
        *, *::before, *::after {
          box-sizing: border-box;
        }
        .site {
          width: 100%;
          max-width: 100%;
          min-width: 0;
          overflow-x: clip !important;
        }
        .site nav {
          width: 100% !important;
          max-width: 100% !important;
          min-width: 0 !important;
          box-sizing: border-box !important;
        }
        .site .wrap {
          width: 100% !important;
          max-width: none !important;
          min-width: 0 !important;
          margin-left: 0 !important;
          margin-right: 0 !important;
          padding-left: clamp(24px, 6vw, 96px) !important;
          padding-right: clamp(24px, 6vw, 96px) !important;
          box-sizing: border-box !important;
        }
        .site .hero-grid,
        .site .about-grid,
        .site .proj-grid,
        .site .cert-grid,
        .site .footer-grid,
        .site .footer-links {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .site .hero-grid > *,
        .site .about-grid > *,
        .site .proj-grid > *,
        .site .cert-grid > *,
        .site .footer-grid > *,
        .site .footer-links > * {
          min-width: 0 !important;
          max-width: 100%;
        }
        .site img, .site video, .site iframe {
          max-width: 100%;
        }
        .site .hero-visual {
          min-width: 0 !important;
          max-width: 100% !important;
        }
        .site .hero-visual .badge {
          max-width: calc(100% - 8px);
        }
        .site .marquee-wrap {
          width: 100% !important;
          max-width: 100% !important;
          min-width: 0 !important;
          box-sizing: border-box !important;
        }
        .site .marquee-track {
          max-width: none !important;
        }
        .site .footer-copy {
          max-width: 100%;
          overflow-wrap: anywhere;
        }
        .site .experience-link {
          display: inline-flex !important;
          max-width: 100%;
          align-items: center;
          flex-wrap: wrap;
        }

        /* --- BACK BAR FIX --- */
        .back-bar {
          display: none;
          align-items: center;
          gap: 10px;
          padding: 12px 18px;
          margin-top: calc(var(--nav-h, 70px) + 24px);
          margin-bottom: 24px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 13px;
          color: var(--ink-soft);
          cursor: pointer;
          width: fit-content;
          background: rgba(255, 36, 54, 0.06);
          border: 1px solid var(--border-red);
          border-radius: 8px;
          transition: all 0.2s ease;
        }
        .back-bar:hover {
          color: var(--red);
          border-color: var(--red);
          background: rgba(255, 36, 54, 0.12);
        }
        .back-bar svg {
          width: 16px;
          height: 16px;
        }
        body.solo-view .back-bar {
          display: flex;
        }

        /* --- SKILLS SECTION --- */
        .site .tag-group {
          margin-bottom: 22px;
        }
        .site .tag-label {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--red);
          letter-spacing: 1px;
          text-transform: uppercase;
          margin-bottom: 10px;
          display: block;
          font-family: 'JetBrains Mono', monospace;
        }
        .site .tags {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
        }
        .site .tag {
          font-size: 13px;
          font-weight: 500;
          padding: 9px 16px;
          border-radius: 6px;
          color: var(--ink);
          background: var(--card);
          border: 1px solid var(--border);
          transition: all 0.25s ease;
          cursor: default;
          font-family: 'JetBrains Mono', monospace;
        }
        .site .tag:hover {
          transform: translateY(-3px);
          background: var(--red);
          color: #000;
          border-color: var(--red);
          box-shadow: 0 0 20px var(--red-glow);
        }

        /* --- FOOTER FIX --- */
        footer {
          position: relative;
          z-index: 2;
          margin-top: 20px;
        }
        .footer-panel {
          position: relative;
          width: 100%;
          padding: 60px 0 0;
          background:
            repeating-linear-gradient(0deg, rgba(255,36,54,0.05) 0px, rgba(255,36,54,0.05) 1px, transparent 1px, transparent 46px),
            repeating-linear-gradient(90deg, rgba(255,36,54,0.05) 0px, rgba(255,36,54,0.05) 1px, transparent 1px, transparent 46px),
            linear-gradient(180deg, #0a0203 0%, #000 100%);
          border-top: 1px solid var(--border-red);
          overflow: hidden;
        }
        .footer-panel::before {
          content: "";
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 220px;
          height: 2px;
          background: linear-gradient(90deg, transparent, var(--red), transparent);
          box-shadow: 0 0 24px 2px var(--red-glow);
        }
        .footer-panel::after {
          content: "";
          position: absolute;
          width: 520px;
          height: 520px;
          border-radius: 50%;
          pointer-events: none;
          background: radial-gradient(circle, var(--red-glow), transparent 55%);
          opacity: 0.35;
          top: -220px;
          left: -160px;
        }
        .footer-grid {
          position: relative;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 40px;
          flex-wrap: nowrap;
          padding-bottom: 44px;
        }
        .footer-brand {
          max-width: 360px;
          text-align: left;
        }
        .footer-brand .fb-name {
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 700;
          font-size: 19px;
          text-align: left;
        }
        .footer-brand .fb-name span {
          color: var(--red);
        }
        .footer-brand p {
          color: var(--ink-soft);
          font-size: 13px;
          margin-top: 10px;
          line-height: 1.6;
          text-align: left;
        }
        .footer-links {
          display: flex;
          gap: 60px;
          flex-wrap: nowrap;
          justify-content: flex-end;
        }
        .footer-col {
          text-align: left;
        }
        .footer-col h5 {
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          color: var(--red);
          letter-spacing: 1.5px;
          text-transform: uppercase;
          margin-bottom: 14px;
          padding-bottom: 8px;
          border-bottom: 1px solid var(--border-red);
        }
        .footer-col a {
          display: flex;
          align-items: center;
          gap: 9px;
          color: var(--ink-soft);
          text-decoration: none;
          font-size: 13px;
          margin-bottom: 12px;
          transition: color 0.2s ease, transform 0.2s ease;
        }
        .footer-col a:hover {
          color: var(--red);
          transform: translateX(3px);
        }
        .footer-col a svg {
          width: 16px;
          height: 16px;
          flex-shrink: 0;
          opacity: 0.85;
        }
        .footer-bottom {
          position: relative;
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 22px 0;
          border-top: 1px solid var(--border-red);
          flex-wrap: wrap;
          gap: 14px;
        }
        .footer-copy {
          font-size: 11px;
          color: var(--ink-soft);
          font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.5px;
          text-align: left;
        }
        .back-top {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(255,36,54,0.08);
          border: 1px solid var(--border-red);
          color: var(--red);
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          padding: 9px 16px;
          border-radius: 6px;
          text-decoration: none;
          cursor: pointer;
          transition: all 0.25s ease;
        }
        .back-top:hover {
          background: var(--red);
          color: #000;
          box-shadow: 0 0 20px var(--red-glow);
          transform: translateY(-2px);
        }
        @media (max-width: 850px) {
          .footer-grid { flex-direction: column; flex-wrap: wrap; }
          .footer-links { justify-content: flex-start; gap: 36px; }
        }
        @media (max-width: 640px) {
          .footer-links { flex-direction: column; gap: 36px; }
          .footer-bottom { flex-direction: column; align-items: flex-start; }
        }

        .site .cta-nav {
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        @media (max-width: 900px) {
          .site nav {
            padding-left: 16px !important;
            padding-right: 16px !important;
            gap: 12px !important;
          }
          .site .nav-logo {
            flex-shrink: 1 !important;
            min-width: 0 !important;
          }
          .site .cta-nav {
            padding: 10px 13px !important;
            font-size: 12px !important;
          }
        }
        @media (max-width: 640px) {
          .site .wrap {
            padding-left: 18px !important;
            padding-right: 18px !important;
          }
          .site .cta-nav {
            padding: 9px 11px !important;
            gap: 5px !important;
            font-size: 11px !important;
          }
        }

        .site .cta-nav:hover {
          color: #120d12 !important;
          transform: translateY(-1px);
          box-shadow: 0 0 26px rgba(255,36,54,0.42), inset 0 1px 0 rgba(255,255,255,0.2) !important;
        }
        .site .cta-nav svg {
          width: 17px;
          height: 17px;
        }
        .site .hero-visual {
          overflow: visible !important;
          min-width: 0;
        }
        .site .hero-visual .badge {
          z-index: 5;
          white-space: nowrap;
        }
        .site .hero-visual .badge.b2 {
          right: 3% !important;
        }
        .site .marquee-wrap {
          width: 100vw !important;
          max-width: none !important;
          margin: 12px 0 78px;
          margin-left: calc(50% - 50vw) !important;
          padding: 15px 0;
          border-top: 1px solid rgba(255,36,54,0.24);
          border-bottom: 1px solid rgba(255,36,54,0.24);
          background: linear-gradient(90deg, rgba(255,36,54,0.025), rgba(255,255,255,0.025), rgba(255,36,54,0.025));
          box-shadow: 0 0 26px rgba(255,36,54,0.08), inset 0 0 22px rgba(255,36,54,0.035);
        }
        .site .marquee-track {
          display: flex;
          width: max-content;
          animation: portfolioMarquee 24s linear infinite;
          will-change: transform;
        }
        .site .marquee-group {
          display: flex;
          align-items: center;
          gap: 52px;
          padding-right: 52px;
        }
        .site .marquee-item {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          white-space: nowrap;
          padding: 5px 0;
          border: 0;
          border-radius: 0;
          color: rgba(255,255,255,0.9);
          background: transparent;
          box-shadow: none;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }
        .site .marquee-item::before {
          content: "";
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #ff2436;
          box-shadow: 0 0 9px #ff2436;
          flex: 0 0 auto;
        }
        .site .experience-link {
          pointer-events: auto !important;
          cursor: pointer !important;
          position: relative !important;
          z-index: 100 !important;
          user-select: none;
          box-shadow: 0 0 12px rgba(255,36,54,0.1);
        }
        .site .experience-link:hover {
          background: rgba(255,36,54,0.1);
          box-shadow: 0 0 18px rgba(255,36,54,0.24);
          transform: translateY(-1px);
        }
        @keyframes portfolioMarquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .site .marquee-track { animation: none; }
        }
      `}</style>

      <div className="snake-wrap" ref={snakeWrapRef}>
        <svg ref={snakeSvgRef} viewBox="0 0 100 800" preserveAspectRatio="none">
          <defs>
            <linearGradient id="snakeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF2436" stopOpacity={0.1} />
              <stop offset="100%" stopColor="#FF2436" stopOpacity={1} />
            </linearGradient>
          </defs>
          <path ref={snakePathRef} className="snake-path" d="" />
          <g className="snake-head" ref={snakeHeadRef}>
            <ellipse className="core" rx={3.4} ry={2.4} />
            <circle className="eye" cx={1.1} cy={-0.9} r={0.6} />
            <circle className="eye" cx={1.1} cy={0.9} r={0.6} />
            <circle className="pupil" cx={1.3} cy={-0.9} r={0.28} />
            <circle className="pupil" cx={1.3} cy={0.9} r={0.28} />
            <circle className="ring" r={5} />
          </g>
        </svg>
      </div>

      <nav ref={navRef} className={scrolled ? "scrolled" : ""}>
        <div className="nav-logo" onClick={closeSolo}>
          AHMAD<span>.</span>ANSARI
        </div>
        <ul className={menuOpen ? "nav-links open" : "nav-links"} id="navLinks">
          <li>
            <a href="#about" className={navLinkClass("about")} onClick={(e) => { e.preventDefault(); handleNavClick("about"); }}>
              About
            </a>
          </li>
          <li>
            <a href="#experience" className={navLinkClass("experience")} onClick={(e) => { e.preventDefault(); handleNavClick("experience"); }}>
              Experience
            </a>
          </li>
          <li>
            <a href="#projects" className={navLinkClass("projects")} onClick={(e) => { e.preventDefault(); handleNavClick("projects"); }}>
              Projects
            </a>
          </li>
          <li>
            <a href="#skills" className={navLinkClass("skills")} onClick={(e) => { e.preventDefault(); handleNavClick("skills"); }}>
              Skills
            </a>
          </li>
        </ul>
        <a
          href="/resume.pdf"
          download="Ahmad-Ansari-Resume.pdf"
          className="cta-nav"
          onClick={handleResumeDownload}
          aria-label="Download Resume"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            whiteSpace: "nowrap",
            flexShrink: 0,
            cursor: "pointer",
            position: "relative",
            zIndex: 20,
            background: "linear-gradient(135deg, #ff2436, #ff5a36)",
            color: "#120d12",
            border: "1px solid rgba(255,255,255,0.18)",
            borderRadius: "7px",
            padding: "12px 18px",
            fontWeight: 800,
            textDecoration: "none",
            boxShadow: "0 0 18px rgba(255,36,54,0.28), inset 0 1px 0 rgba(255,255,255,0.18)"
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" style={{ width: 17, height: 17, flexShrink: 0 }}>
            <path d="M12 3v11" />
            <path d="m7 10 5 5 5-5" />
            <path d="M5 20h14" />
          </svg>
          {downloading ? "Downloading..." : "Download Resume"}
        </a>
        <button
          className={menuOpen ? "hamburger open" : "hamburger"}
          aria-label="Toggle menu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </nav>

      <div className="wrap">
        <section className="hero visible">
          <div className="hero-grid">
            <div>
              <div className="pill">
                <span className="dot"></span> Available for full stack roles &amp; internships
              </div>
              <h1>
                Hi, I'm Mohammad
                <br />
                <span className="grad">Ahmad Ansari</span>
              </h1>
              <p className="hero-sub">
                Full stack developer &amp; CSE undergraduate, building clean, functional web products and optimizing technical SEO & indexing.
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href="mailto:ansariahmad1305@gmail.com">
                  Get in touch →
                </a>
                <a
                  className="btn btn-outline"
                  href="/resume.pdf"
                  download="Ahmad-Ansari-Resume.pdf"
                  onClick={handleResumeDownload}
                  aria-label="Download Resume"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" style={{ width: 18, height: 18 }}>
                    <path d="M12 3v11" />
                    <path d="m7 10 5 5 5-5" />
                    <path d="M5 20h14" />
                  </svg>
                  {downloading ? "Downloading..." : "Download Resume"}
                </a>
              </div>
              <div className="hero-meta">
                <span>📍 Pratapgarh, Uttar Pradesh</span>
                <a href="mailto:ansariahmad1305@gmail.com">✉ ansariahmad1305@gmail.com</a>
                <span>📞 +91 9565251599</span>
                <a
                  href="https://www.linkedin.com/in/mohammad-ahmad-ansari-b2a565350"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  LinkedIn ↗
                </a>
                <a
                  href="https://github.com/ansariahmad1305"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub ↗
                </a>
              </div>
            </div>
            <div className="hero-visual">
              <div className="avatar-ring">
                <div className="avatar-initials">MA</div>
              </div>
              <div className="badge b1">
                <svg viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="2.2" fill="#61DAFB" />
                  <g stroke="#61DAFB" strokeWidth="1.4">
                    <ellipse cx="12" cy="12" rx="10" ry="4.2" />
                    <ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)" />
                    <ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)" />
                  </g>
                </svg>
                React
              </div>
              <div className="badge b2">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M12 2 L21 7 V17 L12 22 L3 17 V7 Z" stroke="#5FA04E" strokeWidth="1.5" fill="rgba(95,160,78,0.15)" />
                </svg>
                Node.js
              </div>
              <div className="badge b3">
                <svg viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" fill="#000" stroke="#fff" strokeWidth="1" />
                  <path d="M8 7 L8 17 M8 7 L16 17 M16 7 L16 13" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Next.js
              </div>
              <div className="badge b4">
                <svg viewBox="0 0 24 24" fill="none">
                  <path d="M8 15c-1.2 1 0 2 3.5 2 4 0 6-1.2 6-2.6 0-1-1-1.6-2.2-1.9" stroke="#E76F00" strokeWidth="1.3" fill="none" />
                  <path d="M7 11h10v3a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill="#F89820" opacity="0.85" />
                  <path d="M9.5 7c-1 1-1 2.2 0 3.2M12.5 6c-1.2 1.2-1.2 2.6 0 3.8" stroke="#E76F00" strokeWidth="1.1" strokeLinecap="round" />
                </svg>
                Java
              </div>
            </div>
          </div>
        </section>

        <div className="marquee-wrap" aria-label="Skills and roles marquee">
          <div className="marquee-track">
            <div className="marquee-group">
              <span className="marquee-item">Full Stack Developer</span>
              <span className="marquee-item">Software Developer</span>
              <span className="marquee-item">Backend Developer</span>
              <span className="marquee-item">REST APIs</span>
              <span className="marquee-item">MongoDB</span>
              <span className="marquee-item">PostgreSQL</span>
              <span className="marquee-item">Node.js</span>
              <span className="marquee-item">Java</span>
              <span className="marquee-item">React</span>
              <span className="marquee-item">Technical SEO</span>
            </div>
            <div className="marquee-group" aria-hidden="true">
              <span className="marquee-item">Full Stack Developer</span>
              <span className="marquee-item">Software Developer</span>
              <span className="marquee-item">Backend Developer</span>
              <span className="marquee-item">REST APIs</span>
              <span className="marquee-item">MongoDB</span>
              <span className="marquee-item">PostgreSQL</span>
              <span className="marquee-item">Node.js</span>
              <span className="marquee-item">Java</span>
              <span className="marquee-item">React</span>
              <span className="marquee-item">Technical SEO</span>
            </div>
          </div>
        </div>

        <section id="about" className={solo.id === "about" && solo.open ? "solo-active" : ""}>
          <div className="section-decor">
            <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="sectionSnakeGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FF2436" stopOpacity={0.85} />
                  <stop offset="100%" stopColor="#FF2436" stopOpacity={0.35} />
                </linearGradient>
                <radialGradient id="avatarGlow" cx="50%" cy="45%" r="60%">
                  <stop offset="0%" stopColor="#FF2436" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="#FF2436" stopOpacity={0} />
                </radialGradient>
              </defs>
              <rect x="0" y="0" width="400" height="400" fill="url(#avatarGlow)" />
              <g fill="none" stroke="url(#sectionSnakeGrad)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" opacity={0.55}>
                <path d="M60 300 H340" />
                <path d="M75 300 V320" />
                <path d="M325 300 V320" />
                <path d="M120 300 L135 280 H265 L280 300 Z" />
                <path d="M150 280 V150 H250 V280" />
                <g strokeWidth={2} opacity={0.9}>
                  <path d="M165 175 h35" />
                  <path d="M165 190 h55" />
                  <path d="M175 205 h45" />
                  <path d="M165 220 h30" />
                  <path d="M175 235 h50" />
                  <path d="M165 250 h20" />
                </g>
                <path d="M295 270 h30 v25 a15 15 0 0 1 -15 15 h0 a15 15 0 0 1 -15 -15 Z" />
                <path d="M325 275 q12 0 12 12 q0 12 -12 12" />
                <path d="M90 300 V270" />
                <path d="M90 270 q-18 -8 -22 -28 q22 2 28 20" />
                <path d="M90 270 q18 -6 22 -26 q-22 0 -28 18" />
              </g>
              <g fill="none" stroke="#FF2436" strokeWidth={2} opacity={0.3}>
                <text x="55" y="120" fontSize="26" stroke="none" fill="#FF2436">&lt;/&gt;</text>
                <text x="300" y="110" fontSize="20" stroke="none" fill="#FF2436">{"{ }"}</text>
              </g>
              <g stroke="#FF2436" opacity={0.12} fill="none">
                <circle cx="200" cy="220" r="160" strokeWidth={1} />
                <circle cx="200" cy="220" r="190" strokeWidth={1} />
              </g>
            </svg>
          </div>
          <div className="back-bar" onClick={closeSolo}>
            <BackArrow />
            Back to portfolio
          </div>
          <div className="eyebrow">About Me</div>
          <div className="sec-head">
            <div className="sec-title">A little about my journey</div>
          </div>
          <div className="about-grid">
            <div className="card about-text">
              <p>
                I'm a Computer Science undergraduate at SHUATS, currently in my 3rd year, building full stack web
                applications, fixing production workflows, and handling technical SEO.
              </p>
              <p>
                Experienced as a Full Stack Developer Intern at <strong>Visiomatix Media Pvt. Ltd.</strong> and handling technical SEO for production websites like B Vyapari.
              </p>
              <p>
                I also work on auction mechanism design, applying algorithmic bidding strategies and resource
                allocation models to optimize outcomes.
              </p>
            </div>
            <div className="stats">
              <div className="stat-box">
                <div className="stat-num">3+</div>
                <div className="stat-label">MONTHS INTERNSHIP</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">4</div>
                <div className="stat-label">CERTIFICATIONS</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">7+</div>
                <div className="stat-label">TECH STACKS</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">2028</div>
                <div className="stat-label">GRAD YEAR</div>
              </div>
            </div>
          </div>
        </section>

        <section id="experience" className={solo.id === "experience" && solo.open ? "solo-active" : ""}>
          <div className="section-decor">
            <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id="expWatermarkGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FF2436" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#FF2436" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <g fill="none" stroke="url(#expWatermarkGrad)" strokeWidth={1.5} opacity={0.4}>
                <circle cx="320" cy="100" r="80" strokeDasharray="4 4" />
                <circle cx="320" cy="100" r="60" />
                <path d="M50 350 L100 300 L150 350 L200 300" strokeWidth={2} />
                <text x="30" y="90" fontSize="46" fontWeight="bold" fill="#FF2436" opacity="0.08" stroke="none" fontFamily="Space Grotesk, sans-serif">EXPERIENCE</text>
              </g>
            </svg>
          </div>
          <div className="back-bar" onClick={closeSolo}>
            <BackArrow />
            Back to portfolio
          </div>
          <div className="eyebrow">Experience</div>
          <div className="sec-head">
            <div className="sec-title">Where I've worked</div>
          </div>

          <div className="exp-card">
            <div className="exp-dot-col">
              <div className="exp-dot"></div>
              <div className="exp-line"></div>
            </div>
            <div className="exp-body card">
              <div className="exp-title">Full Stack Developer — Visiomatix Media Pvt. Ltd.</div>
              <div className="exp-org">
                Website:{" "}
                <a
                  href="https://visiomatixacademy.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open Visiomatix Academy website"
                  className="experience-link"
                  onClick={(e) => { e.stopPropagation(); }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    color: "var(--red)",
                    textDecoration: "none",
                    border: "1px solid var(--red)",
                    borderRadius: "6px",
                    padding: "5px 9px",
                    cursor: "pointer",
                    pointerEvents: "auto",
                    position: "relative",
                    zIndex: 50,
                    fontWeight: 700
                  }}
                >
                  Visiomatix Academy (visiomatixacademy.com) ↗
                </a>
              </div>
              <div className="exp-meta">Production Development & Maintenance</div>
              <ul>
                <li>Handled overall production website development and continuous maintenance.</li>
                <li>Fixed Insights/Articles flow: Ensured new articles saved from the home page directly appear in the Articles/Insights section.</li>
                <li>Improved and fixed Contact page UI/UX issues.</li>
                <li>Resolved company branding and UI issues regarding logos and company names.</li>
                <li>Fixed mobile navbar working issues across various mobile devices.</li>
                <li>Troubleshot and fixed sitemap issues caused by URL changes.</li>
                <li>Worked on Google Search Console for website indexing and unindexed pages.</li>
                <li>Setup and monitored Google Analytics for website traffic insights.</li>
                <li>Handled Firebase backend and data-related implementations and updates.</li>
              </ul>
            </div>
          </div>

          <div className="exp-card">
            <div className="exp-dot-col">
              <div className="exp-dot"></div>
              <div className="exp-line"></div>
            </div>
            <div className="exp-body card">
              <div className="exp-title">Technical SEO & Web Development — B Vyapari</div>
              <div className="exp-org">
                Website:{" "}
                <a
                  href="https://bvyapari.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open B Vyapari website"
                  className="experience-link"
                  onClick={(e) => { e.stopPropagation(); }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    color: "var(--red)",
                    textDecoration: "none",
                    border: "1px solid var(--red)",
                    borderRadius: "6px",
                    padding: "5px 9px",
                    cursor: "pointer",
                    pointerEvents: "auto",
                    position: "relative",
                    zIndex: 50,
                    fontWeight: 700
                  }}
                >
                  B Vyapari (bvyapari.in) ↗
                </a>
              </div>
              <div className="exp-meta">Technical SEO & Google Indexing</div>
              <ul>
                <li>Worked extensively on Google indexing for website pages.</li>
                <li>Troubleshot "Not indexed", "Not Found", and "Discovered – currently not indexed" issues.</li>
                <li>Handled proper canonical tag implementations for alternative pages.</li>
                <li>Resolved indexing-related issues for redirected pages using Google Search Console.</li>
                <li>Improved the overall technical SEO structure of the website.</li>
              </ul>
            </div>
          </div>

          <div className="exp-card">
            <div className="exp-dot-col">
              <div className="exp-dot"></div>
              <div className="exp-line"></div>
            </div>
            <div className="exp-body card">
              <div className="exp-title">Virtual Internship — Zetheta Algorithms</div>
              <div className="exp-org">Virtual Experience Program</div>
              <div className="exp-meta">Auction Mechanism Design & Algorithms</div>
              <ul>
                <li>Worked on Auction Mechanism Design projects applying algorithmic strategies.</li>
                <li>Applied Java and Object-Oriented Programming (OOP) concepts.</li>
                <li>Focused on algorithmic thinking and mechanism-design related implementations.</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="projects" className={solo.id === "projects" && solo.open ? "solo-active" : ""}>
          <div className="back-bar" onClick={closeSolo}>
            <BackArrow />
            Back to portfolio
          </div>
          <div className="eyebrow">Projects</div>
          <div className="sec-head">
            <div className="sec-title">Things I've built</div>
          </div>
          <div className="proj-grid">
            <div className="proj-card">
              <div className="proj-icon">🏥</div>
              <h4>Healthcare / Hospital Management Platform</h4>
              <p><strong>Status:</strong> Personal Project — In Progress</p>
              <p>Complete end-to-end development including UI/UX design, frontend, backend API integration, user auth, and doctor booking system with user dashboard.</p>
              <div className="stack">
                <span className="chip">HTML/CSS/JS</span>
                <span className="chip">Backend APIs</span>
                <span className="chip">MongoDB Atlas</span>
              </div>
            </div>
            <div className="proj-card">
              <div className="proj-icon">📈</div>
              <h4>Auction Mechanism Designer</h4>
              <p>Algorithmic bidding strategies and allocation models applying mechanism design theory.</p>
              <div className="stack">
                <span className="chip">Algorithms</span>
                <span className="chip">Mechanism Design</span>
              </div>
            </div>
            <div className="proj-card">
              <div className="proj-icon">🎨</div>
              <h4>Front-end &amp; API Integration</h4>
              <p>Responsive UI with Web3Forms integration for client-side email and notifications.</p>
              <div className="stack">
                <span className="chip">HTML5</span>
                <span className="chip">CSS3</span>
                <span className="chip">Web3Forms</span>
              </div>
            </div>
            <div className="proj-card">
              <div className="proj-icon">🧮</div>
              <h4>Java Calculator Utility</h4>
              <p>Core OOP-based calculator application built end-to-end in IntelliJ IDEA.</p>
              <div className="stack">
                <span className="chip">Java</span>
                <span className="chip">OOP</span>
              </div>
            </div>
          </div>
        </section>

        <section id="skills" className={solo.id === "skills" && solo.open ? "solo-active" : ""}>
          <div className="back-bar" onClick={closeSolo}>
            <BackArrow />
            Back to portfolio
          </div>
          <div className="eyebrow">Skills</div>
          <div className="sec-head"><div className="sec-title">What I work with</div></div>
          <div className="tag-group">
            <span className="tag-label">Languages</span>
            <div className="tags"><span className="tag">Java</span><span className="tag">C</span><span className="tag">C++</span><span className="tag">JavaScript</span><span className="tag">HTML5</span><span className="tag">CSS3</span></div>
          </div>
          <div className="tag-group">
            <span className="tag-label">Frontend</span>
            <div className="tags"><span className="tag">React</span><span className="tag">Next.js</span><span className="tag">Tailwind CSS</span><span className="tag">Responsive Design</span></div>
          </div>
          <div className="tag-group">
            <span className="tag-label">Backend &amp; Deployment</span>
            <div className="tags"><span className="tag">Node.js</span><span className="tag">Express.js</span><span className="tag">Netlify</span><span className="tag">Vercel</span><span className="tag">Web3Forms</span></div>
          </div>
          <div className="tag-group">
            <span className="tag-label">Concepts &amp; Tools</span>
            <div className="tags"><span className="tag">Data Structures &amp; Algorithms</span><span className="tag">OOP</span><span className="tag">Auction Mechanism Design</span><span className="tag">Git</span><span className="tag">GitHub</span><span className="tag">IntelliJ IDEA</span><span className="tag">VS Code</span></div>
          </div>
        </section>

        <section id="certs">
          <div className="eyebrow">Certifications</div>
          <div className="sec-head">
            <div className="sec-title">Achievements &amp; recognition</div>
          </div>
          <div className="cert-grid">
            <div className="cert">
              <div className="cert-badge">🏆</div>
              <div>
                <div className="cert-title">Zetheta Virtual Internship</div>
                <div className="cert-meta">Auction Mechanism and Algorithmic Strategy</div>
              </div>
            </div>
            <div className="cert">
              <div className="cert-badge">☁️</div>
              <div>
                <div className="cert-title">AWS Virtual Experience — The Forage</div>
                <div className="cert-meta">Designing a simple, scalable hosting architecture</div>
              </div>
            </div>
            <div className="cert">
              <div className="cert-badge">💼</div>
              <div>
                <div className="cert-title">JP Morgan Chase &amp; Co. — The Forage</div>
                <div className="cert-meta">Software Engineering Virtual Experience</div>
              </div>
            </div>
            <div className="cert">
              <div className="cert-badge">🎯</div>
              <div>
                <div className="cert-title">Google BigCode 2026</div>
                <div className="cert-meta">National-level coding challenge, qualified &amp; participated</div>
              </div>
            </div>
          </div>
        </section>

        <section id="contact">
          <div className="contact-box">
            <h2>Let's build something together</h2>
            <p>Open to full stack development roles, internships, and collaborations.</p>
            <a className="btn-red" href="mailto:ansariahmad1305@gmail.com">
              Email Me →
            </a>
          </div>
        </section>
      </div>

      <footer>
        <div className="footer-panel">
          <div className="wrap">
            <div className="footer-grid">
              <div className="footer-brand">
                <div className="fb-name">AHMAD<span>.</span>ANSARI</div>
                <p>Full stack developer &amp; CSE undergraduate from Pratapgarh, UP — building clean, functional web products and exploring algorithmic problem-solving.</p>
              </div>
              <div className="footer-links">
                <div className="footer-col">
                  <h5>Navigate</h5>
                  <a href="#about" onClick={(e) => { e.preventDefault(); openSolo("about"); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="3.2" /><path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6" /></svg>About</a>
                  <a href="#experience" onClick={(e) => { e.preventDefault(); openSolo("experience"); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3.5" y="7" width="17" height="12" rx="1.6" /><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7" /></svg>Experience</a>
                  <a href="#projects" onClick={(e) => { e.preventDefault(); openSolo("projects"); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 3 5 7l4 4M15 3l4 4-4 4" /><path d="M13 5 11 19" /></svg>Projects</a>
                  <a href="#skills" onClick={(e) => { e.preventDefault(); openSolo("skills"); }}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></svg>Skills</a>
                </div>
                <div className="footer-col">
                  <h5>Connect</h5>
                  <a href="mailto:ansariahmad1305@gmail.com"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6 8.5 6.5L20.5 6" /></svg>ansariahmad1305@gmail.com</a>
                  <a href="tel:+919565251599" onClick={handleCopy}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 5 5L14 13l5 2v3a2 2 0 0 1-2 2C10.5 20 4 13.5 4 6a2 2 0 0 1 1-2z" /></svg>+91 95652 51599</a>
                  <a href="https://www.linkedin.com/in/mohammad-ahmad-ansari-b2a565350" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.94 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM3.5 8.5h3.9V21H3.5V8.5zM10 8.5h3.7v1.7h.05c.5-.95 1.8-1.95 3.7-1.95 3.95 0 4.7 2.6 4.7 6V21h-3.9v-5.7c0-1.35-.03-3.1-1.9-3.1-1.9 0-2.2 1.5-2.2 3v5.8H10V8.5z" /></svg>LinkedIn</a>
                  <a href="https://www.instagram.com/ahmadansari_13" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="1" /></svg>Instagram</a>
                  <a href="https://github.com/ansariahmad1305" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.58 2 12.26c0 4.54 2.87 8.39 6.84 9.75.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.37-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.31.1-2.72 0 0 .84-.28 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.46.1 2.72.64.72 1.03 1.64 1.03 2.76 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.27 10.27 0 0 0 22 12.26C22 6.58 17.52 2 12 2z" /></svg>GitHub</a>
                </div>
              </div>
            </div>
            <div className="footer-bottom">
              <div className="footer-copy">© 2026 MOHAMMAD AHMAD ANSARI — BUILT FROM PRATAPGARH, UP</div>
              <a className="back-top" href="#top" onClick={(e) => { e.preventDefault(); backToTop(); }}>↑ Back to top</a>
            </div>
          </div>
        </div>
      </footer>

      <div
        className={toast.show ? "toast show" : "toast"}
        style={{ left: toast.x, top: toast.y }}
      >
        <span className="toast-dot"></span>
        <span>{toast.text}</span>
      </div>
    </div>
  );
}

export default App;