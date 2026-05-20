"use client";

import { useEffect, useState } from "react";

/**
 * Fixed top header for the Wayfind Trips marketing page.
 *
 * The original Stitch design assumes a transparent header overlaying a dark
 * hero image, with the logo + nav recoloring once the user scrolls past the
 * hero. We replicate that with a tiny scroll listener.
 */
export default function WayfindHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 w-full z-50 transition-all duration-500 py-6 px-6 md:px-16 ${
        scrolled
          ? "bg-wf-surface/95 backdrop-blur-md shadow-md"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-[1280px] mx-auto flex items-center justify-between">
        {/* Logo */}
        <div className="flex-shrink-0">
          <a className="block" href="#">
            <svg
              className="w-32 md:w-40 transition-colors duration-300"
              fill="none"
              height="40"
              viewBox="0 0 142 40"
              width="142"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M21.3635 9.41797L17.6061 40.0004H14.9416L10.6613 24.7974L6.42198 40.0004H3.75744L0 9.41797H4.85035L6.51017 24.6651L9.30701 14.2715H12.0566L14.8534 24.6651L16.5133 9.41797H21.3635Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M31.9154 35.15C31.1434 35.1502 30.3961 35.4216 29.8038 35.9167C29.2115 36.4117 28.8118 37.099 28.6745 37.8586L28.2903 40.0004H23.3958L28.6588 9.41797H35.1469L40.435 40.0004H35.5406L35.1563 37.8586C35.019 37.099 34.6194 36.4117 34.027 35.9167C33.4347 35.4216 32.6874 35.1502 31.9154 35.15ZM33.8367 30.3438L31.9154 19.3769L29.9942 30.3438H33.8367Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M50.1021 16.0626L50.0013 16.3776L48.795 20.3681L46.7635 13.4831L41.4628 9.38867H40.4896L46.3919 29.231V39.9994H51.2391V29.2499L54.1178 19.628L54.2343 19.2469L50.1021 16.0626Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M75.7595 9.41797L81.1137 9.89987V9.41797H75.7595ZM68.4427 40.0004H73.2491V33.8051L68.4427 30.284V40.0004Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M89.7604 9.41797V10.6778L94.5667 11.1093V9.41797H89.7604Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M113.495 9.41797V12.8258L118.304 13.2573V9.41797H113.495ZM103.359 9.41797V11.9093L107.517 12.2841L106.156 9.41797H103.359Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M139.4 11.2511C138.09 10.029 136.401 9.41797 134.333 9.41797H127.089V14.051L131.886 14.4888V14.2274H134.333C135.146 14.2274 135.744 14.4037 136.122 14.7565C136.162 14.7946 136.198 14.8369 136.229 14.8825L141.47 15.3581C141.283 13.7889 140.55 12.3353 139.4 11.2511Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M35.5913 10.3926H28.2465C28.0126 10.3926 27.7883 10.2997 27.6229 10.1344C27.4575 9.96898 27.3646 9.74463 27.3646 9.51072C27.3646 9.39497 27.3874 9.28029 27.4318 9.17325C27.4761 9.06628 27.541 8.96907 27.6229 8.88717C27.7048 8.80526 27.802 8.74034 27.909 8.69602C28.016 8.6517 28.1306 8.62891 28.2465 8.62891H35.5913C35.7071 8.62891 35.8218 8.6517 35.9288 8.69602C36.0358 8.74034 36.133 8.80526 36.2149 8.88717C36.2968 8.96907 36.3617 9.06628 36.406 9.17325C36.4504 9.28029 36.4732 9.39497 36.4732 9.51072C36.4732 9.74463 36.3803 9.96898 36.2149 10.1344C36.0495 10.2997 35.8252 10.3926 35.5913 10.3926Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M27.8906 4.0283C27.8906 2.95994 28.315 1.93532 29.0705 1.17986C29.8259 0.42441 30.8505 0 31.919 0C32.9873 0 34.0119 0.42441 34.7674 1.17986C35.5228 1.93532 35.9473 2.95994 35.9473 4.0283H27.8906Z"
                fill={scrolled ? "#1b1c1c" : "#ffffff"}
              />
              <path
                d="M73.2491 14.2193V21.9106H78.7102V26.7168H73.2491V33.8034L68.4427 30.2821V9.41309H75.7595L81.1137 9.8981V14.2193H73.2491Z"
                fill="#F79320"
              />
              <path
                d="M94.5823 11.1141V39.9957H89.776V10.6826L94.5823 11.1141Z"
                fill="#F79320"
              />
              <path
                d="M118.304 13.2562V39.9961H115.504L108.166 24.4907V39.9961H103.359V11.9082L107.517 12.2799L113.495 24.8813V12.8247L118.304 13.2562Z"
                fill="#F79320"
              />
              <path
                d="M141.588 16.9285V32.6575C141.605 33.7437 141.428 34.8242 141.065 35.848C140.693 36.7832 140.11 37.6197 139.362 38.2921C138.102 39.4302 136.422 39.9981 134.322 39.996H127.078V14.0498L131.887 14.4876V35.1992H134.335C135.207 35.1992 135.821 35.0386 136.167 34.7205C136.577 34.3677 136.798 33.6843 136.798 32.6638V16.9285C136.798 16.0057 136.615 15.3191 136.247 14.875L141.488 15.3506C141.562 15.8731 141.596 16.4007 141.588 16.9285Z"
                fill="#F79320"
              />
              <path
                d="M46.7643 13.4918L41.4635 9.41309H45.5612L46.7643 13.4918Z"
                fill="#F79320"
              />
              <path
                d="M57.1813 9.41309L54.2365 19.2429L50.1042 16.0618L52.1136 9.41309H57.1813Z"
                fill="#F79320"
              />
            </svg>
          </a>
        </div>

        {/* Centered Pill Nav */}
        <nav className="hidden lg:block">
          <div className="bg-white/95 backdrop-blur-md px-8 py-3.5 rounded-full shadow-lg border border-wf-outline-variant/20 flex items-center gap-8">
            {[
              "Destinations",
              "Experiences",
              "Projet sur mesure",
              "Inspirations",
              "À propos",
              "Blog",
            ].map((label) => (
              <a
                key={label}
                className="text-[13px] uppercase tracking-[0.12em] text-wf-on-surface hover:text-wf-primary transition-colors font-medium"
                href="#"
              >
                {label}
              </a>
            ))}
          </div>
        </nav>

        {/* CTA */}
        <div className="flex items-center gap-4">
          <button className="bg-wf-crimson text-white px-8 py-3.5 text-[12px] uppercase tracking-[0.2em] rounded-full hover:bg-wf-primary transition-all shadow-xl font-bold border-2 border-white/20">
            Plan Your Trip
          </button>
          <button
            className={`lg:hidden ${scrolled ? "text-wf-on-surface" : "text-white"}`}
            aria-label="Open menu"
          >
            <span className="material-symbols-outlined text-3xl">menu</span>
          </button>
        </div>
      </div>
    </header>
  );
}
