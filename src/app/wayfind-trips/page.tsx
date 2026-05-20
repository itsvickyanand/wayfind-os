import WayfindHeader from "./header";

const HERO_IMG =
  "https://lh3.googleusercontent.com/aida/ADBb0ugIFR55Onoc3ho02dSCXsvOd-1f0z66cmIPIHv9Lb_0d_rTibHbzVWttD-s58hJP80RK6QHbZhGFKJLZRC_1MGYK26x-hidv3LZlqPBivmmH3724KEWpldXkpPrfJZQXrKaEoSR-XRMpGrAAxJkYL1D9KMSjLE5iAxN_8yjvyMtq06vBkftBQ3bDi8FZbE_P2BS9nj0nmEcb2LnhVAkq8x_GFkMxPjNBou2y3FJucUrMRbQbOSa5BQSX48X";
const STORY_IMG =
  "https://lh3.googleusercontent.com/aida/ADBb0ujXF6AklPLzhDjxQ7_mVZCMXciVghGWAQWlOXmSABRIjYiR28-k9j_d63TEY8kU2si8a3bMGlWZIbA1qNWtSyVEoHq43Js6WBTgr4dq-xUZZH57XVwWHjHlvogouJrZu4yOxpI2fmyxPbzcQLr4XQCAkNnmoZ8z3Iz3riuQVPeiBl8k3UagTtYXkjRBNz41QObHl01TkNHs82qpnebZXXMhFe_U8Jf8vflPl6heO5aPe4t20sAqibIMU5QW";
const ANDAMAN_IMG =
  "https://lh3.googleusercontent.com/aida/ADBb0uhzfz-zx5Wzo3PdYTinmYzOS-dv_IEENO2ZtAnmVS0m5j69m1o9ba7qPIhkPIfIPihoUcyaQ4v3oqYs0ibuCDcheBm13eLMJHFocVIGGXD84LuuqNJ15zSmPIpIohstCBDbg4tYUgzMFZMu2VU219V_vpcT41OeKyNhvzhHAnxlneDr4jsUZD-q9AvLARcK_HzH6-07UPyNzYBqOQ2gWfXqSZ96qrN_uyrCMwrJx-Ov1ZZdvb-JRphnL0L4";
const BALI_IMG =
  "https://lh3.googleusercontent.com/aida/ADBb0uinElNPUOvUMH4YE0xcnFjubZS1MoRiHz080UCVx7Vt79vgdfzAlNBnPILp8zI6sVmtwZZdzWzNSPzrJKo4fGWajL4JDnKN2RBOSvOQ1-U0bMAv6G4TubqjB9dyuKmcERpVnnEVJjxjzJ5nM-LKLzzOvcx10XlCKxxMVOhRDhs3st0HhtRUh8dKuV6CGImVgmoCuqplV4JQx-aXEr1x9lfe9WPDV1kdI3dug-xFxMpPSvl4azo5NzKD-XOC";
const BALI_OFFER_IMG =
  "https://lh3.googleusercontent.com/aida/ADBb0ujq2Qs8SehdUrZEEVHLMw_dKn-AbWz0R8VhaZUM2Xya87q73IPDf7C2LBee2FPkE6LfigvACWWCPHmrwAbPKIjhG17p2vck6TQTRjzZBwSza-DEl-TUuNTWmao5JzZaG4pLIBBdngZKexfPCfP2QgeZL43qAFb0h5bdJhLnhv05VpcFd8uS1Qdfx9c-GHifnDBIdMDneIIP8fRaL4jnac1rh_rZGtuPGAUhTWas5yN5Q3msqjdnvotsrj4-";
const ANDAMAN_OFFER_IMG =
  "https://lh3.googleusercontent.com/aida/ADBb0ujXPIXDgxKUKBtXS4HxrTz1HozjtqNmfb-OsQaNnZgFYRCO-FHBqhmfAitH_Tu61SIeKJdUzHzJyzgBmcUqiNF0wZz4dgHjc-aK_vxG5n0gSt36jjVyOOyyNAAkYr-LRoLpiBGaml4yBjcjMDMfkjRhzkx_cL6rAMKEqCV8lPIMX28c12hf0ncVVAsqBCUq2YbBjndBzcxS-LyIO6mGV5vKMsk-Y2sbV3bLetNhSTVGem7upqym9eGoKiud";
const BALI_ALT_OFFER_IMG =
  "https://lh3.googleusercontent.com/aida/ADBb0ugy-7Xf4himX3EhpEuxtfZ8kn_yOT9agrW9cH-dN4y_Jz05PjQvdOeQupa7kRsYTeKbnbS19-Hh0lYs3iJvLBX5z-gQosUUJUuxtgrDc-R6kJZGzgi960GPbfwFPk0APPBiLfpc3buOZ1_Z3yKxNA49ytwZ52WMO769aTVIjIo19u1lOeJ4WW2S2HHCVNFcVg2E2R_vu2rP6Lp7eHVx1U6RaruAd_qJyHgHvU8vJPo-oWraFKBJbKwGZ4A7";

const serif = { fontFamily: "var(--font-wf-serif)" } as const;

const valueProps = [
  {
    icon: "edit_road",
    title: "Customizable Trips",
    body:
      "Traveling with a group or a couple? We customize trips to fit your specific needs and desires with meticulous attention to detail.",
    offset: false,
  },
  {
    icon: "touch_app",
    title: "Simple Booking",
    body:
      "Book any trip effortlessly from your mobile device with our dedicated team of travel concierge agents at your service.",
    offset: true,
  },
  {
    icon: "payments",
    title: "Affordable Pricing",
    body:
      "We offer reasonable prices with full transparency. No hidden costs, just honest luxury and unparalleled value for your journey.",
    offset: false,
  },
  {
    icon: "verified_user",
    title: "Expert Tour Guides",
    body:
      "Travel worry-free with our experienced local guides, ready to provide cultural depth and assist you anytime, anywhere.",
    offset: true,
  },
];

const offers = [
  {
    img: BALI_OFFER_IMG,
    alt: "Bali honeymoon package offer",
    discount: "20% Off",
    nights: "7 Nights",
    title: "High-End Bali Immersion",
    description:
      "Include Beach Side Dinners. Expertly curated luxury honeymoon tour.",
    price: "₹48,200",
    per: "/ person",
  },
  {
    img: ANDAMAN_OFFER_IMG,
    alt: "Andaman luxury package offer",
    discount: "10% Off",
    nights: "5 Nights",
    title: "Andaman Yatra: Paradise",
    description:
      "Couple's Journey into Paradise. Recommended by our travel experts.",
    price: "₹43,095",
    per: "/ couple",
  },
  {
    img: BALI_ALT_OFFER_IMG,
    alt: "Bali cultural package offer",
    discount: "15% Off",
    nights: "6 Nights",
    title: "Bali Extraordinary Trip",
    description:
      "Visit the Culture & People. Extraordinary experience guaranteed.",
    price: "₹27,900",
    per: "/ person",
  },
];

const testimonials = [
  {
    quote:
      "The Bali luxury tour was truly beyond expectations. From the local temples to the private beach dinners, everything was perfect.",
    initials: "AK",
    name: "Ananya Kapoor",
    city: "Mumbai, India",
  },
  {
    quote:
      "Andaman Yatra was seamless. Our guide was exceptional and knew all the hidden spots away from the usual crowds.",
    initials: "RM",
    name: "Rahul Mehta",
    city: "Delhi, India",
  },
  {
    quote:
      "Wayfind Trips made planning our anniversary trip effortless. The customization options are what set them apart.",
    initials: "SP",
    name: "Sneha Patel",
    city: "Gujarat, India",
  },
];

export default function WayfindTripsPage() {
  return (
    <>
      <WayfindHeader />

      {/* Hero */}
      <section className="relative h-screen min-h-[700px] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt="Serene landscape of traveler overlooking islands"
            className="w-full h-full object-cover"
            src={HERO_IMG}
          />
          <div className="absolute inset-0 wf-hero-vignette" />
        </div>
        <div className="relative z-10 text-center px-6 max-w-5xl mt-16">
          <h1
            className="text-6xl md:text-[100px] text-white leading-[0.9] mb-8 drop-shadow-lg"
            style={serif}
          >
            Discover Wonders <br /> With Us
          </h1>
          <p className="text-lg md:text-xl text-white/90 font-light tracking-[0.1em] uppercase mb-12 max-w-2xl mx-auto border-y border-white/20 py-4">
            Traveling is an Art — Find Way with WayFindTrips
          </p>
          <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
            <button className="bg-wf-crimson text-white px-12 py-5 text-xs uppercase tracking-[0.25em] rounded-full hover:bg-[#a60a01] transition-all min-w-[240px] shadow-xl">
              Book A Trip
            </button>
            <button className="bg-white/10 backdrop-blur-md border border-white/40 text-white px-12 py-5 text-xs uppercase tracking-[0.25em] rounded-full hover:bg-white hover:text-wf-primary transition-all min-w-[240px]">
              Explore Journal
            </button>
          </div>
        </div>
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10 animate-bounce">
          <span className="material-symbols-outlined text-white/60 text-3xl">
            expand_more
          </span>
        </div>
      </section>

      {/* Brand Story */}
      <section className="py-24 md:py-32 px-6 md:px-16 max-w-[1280px] mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-16 items-center">
          <div className="md:col-span-7 space-y-8">
            <span className="text-xs uppercase tracking-widest text-wf-primary font-bold">
              Our Philosophy
            </span>
            <h2
              className="text-5xl md:text-6xl text-wf-on-surface leading-tight"
              style={serif}
            >
              Traveling is an Art, <br />
              <span className="italic text-wf-primary">
                Crafted by Experience.
              </span>
            </h2>
            <p className="text-lg text-wf-on-surface-variant leading-relaxed max-w-2xl">
              Visiting a new place isn&apos;t just about taking photos—it&apos;s
              about immersing yourself in the experience! With us, you&apos;ll
              chat with locals, explore unique cultures, and savor delicious
              local dishes. We believe real traveling means diving into every
              aspect of your destination.
            </p>
            <div className="flex items-center gap-6 pt-4">
              <div className="flex -space-x-3">
                <div className="w-12 h-12 rounded-full border-2 border-wf-surface bg-wf-primary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-wf-primary text-xl">
                    group
                  </span>
                </div>
                <div className="w-12 h-12 rounded-full border-2 border-wf-surface bg-wf-secondary/10 flex items-center justify-center">
                  <span className="material-symbols-outlined text-wf-secondary text-xl">
                    sentiment_very_satisfied
                  </span>
                </div>
              </div>
              <div>
                <p className="text-sm font-bold text-wf-on-surface">
                  2,000+ Happy Explorers
                </p>
                <p className="text-sm text-wf-on-surface-variant">
                  Trusted by travelers worldwide
                </p>
              </div>
            </div>
          </div>
          <div className="md:col-span-5 relative group">
            <div className="aspect-[4/5] overflow-hidden rounded-sm border-t-8 border-wf-crimson shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Candid travel photography capturing cultural immersion"
                className="w-full h-full object-cover grayscale-[20%] group-hover:grayscale-0 transition-all duration-700"
                src={STORY_IMG}
              />
            </div>
            <div className="absolute -bottom-6 -left-6 bg-wf-beige p-8 border border-wf-outline-variant/30 hidden md:block shadow-lg">
              <p
                className="text-3xl font-semibold text-wf-primary"
                style={serif}
              >
                10+
              </p>
              <p className="text-xs uppercase tracking-widest">
                Global Destinations
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Destination Bento */}
      <section className="bg-wf-beige py-24 md:py-32">
        <div className="px-6 md:px-16 max-w-[1280px] mx-auto">
          <div className="flex justify-between items-end mb-16">
            <div>
              <span className="text-xs uppercase tracking-widest text-wf-primary font-bold">
                The Collection
              </span>
              <h2 className="text-5xl mt-2" style={serif}>
                Desired Vacation Spots
              </h2>
            </div>
            <button className="hidden md:flex items-center gap-2 text-xs uppercase tracking-widest text-wf-on-surface-variant hover:text-wf-primary transition-colors">
              View All Destinations{" "}
              <span className="material-symbols-outlined">trending_flat</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 h-[600px] md:h-[700px]">
            {/* Andaman */}
            <div className="md:col-span-7 relative group overflow-hidden rounded-sm cursor-pointer border-t-4 border-wf-crimson shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Stunning beaches of Andaman"
                className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                src={ANDAMAN_IMG}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-wf-on-surface/80 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 p-10 w-full">
                <h3 className="text-white text-4xl mb-3" style={serif}>
                  Andaman
                </h3>
                <p className="text-white/80 max-w-md mb-6">
                  Explore Andaman&apos;s stunning beaches, vibrant islands, and
                  thrilling adventures. Discover your perfect getaway.
                </p>
                <a
                  className="inline-flex items-center gap-2 text-white uppercase tracking-[0.15em] group/link"
                  href="#"
                >
                  Explore Andaman{" "}
                  <span className="material-symbols-outlined transition-transform group-hover/link:translate-x-2">
                    arrow_forward
                  </span>
                </a>
              </div>
            </div>
            {/* Bali */}
            <div className="md:col-span-5 relative group overflow-hidden rounded-sm cursor-pointer border-t-4 border-wf-crimson shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                alt="Scenic island landscape of Bali"
                className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
                src={BALI_IMG}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-wf-on-surface/80 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 p-10 w-full">
                <h3 className="text-white text-4xl mb-3" style={serif}>
                  Bali
                </h3>
                <p className="text-white/80 mb-6">
                  Discover Bali&apos;s amazing beaches, scenic islands, and fun
                  adventures. Find your perfect sanctuary.
                </p>
                <a
                  className="inline-flex items-center gap-2 text-white uppercase tracking-[0.15em] group/link"
                  href="#"
                >
                  Explore Bali{" "}
                  <span className="material-symbols-outlined transition-transform group-hover/link:translate-x-2">
                    arrow_forward
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Value Props */}
      <section className="py-24 bg-wf-surface px-6 md:px-16 max-w-[1280px] mx-auto">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-24">
            <span className="text-xs uppercase tracking-[0.3em] text-wf-primary font-bold mb-4 block">
              Our Essence
            </span>
            <h2
              className="text-5xl md:text-6xl mb-6 text-wf-on-surface"
              style={serif}
            >
              Find Way Beyond Boundaries
            </h2>
            <p className="text-wf-on-surface-variant max-w-2xl mx-auto leading-relaxed opacity-80 italic text-lg">
              Join WayFindTrips and explore beyond borders. Our custom trips
              reveal breathtaking spots, from secret natural wonders to bustling
              cities.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-20">
            {valueProps.map((vp) => (
              <div
                key={vp.title}
                className={`flex gap-8 group ${vp.offset ? "md:mt-12" : ""}`}
              >
                <div className="flex-shrink-0">
                  <div className="w-20 h-20 bg-wf-beige/50 rounded-full flex items-center justify-center group-hover:bg-wf-primary group-hover:text-white transition-all duration-500 shadow-sm group-hover:shadow-xl group-hover:-translate-y-1">
                    <span className="material-symbols-outlined text-3xl">
                      {vp.icon}
                    </span>
                  </div>
                </div>
                <div className="space-y-4">
                  <h3
                    className="text-2xl tracking-wide text-wf-on-surface"
                    style={serif}
                  >
                    {vp.title}
                  </h3>
                  <p className="text-wf-on-surface-variant leading-relaxed">
                    {vp.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Offers */}
      <section className="py-24 bg-wf-surface-container-low">
        <div className="px-6 md:px-16 max-w-[1280px] mx-auto">
          <h2
            className="text-5xl mb-16 text-center text-wf-on-surface"
            style={serif}
          >
            Most Chosen Packages
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {offers.map((offer) => (
              <div
                key={offer.title}
                className="bg-wf-surface group relative overflow-hidden rounded-sm border-t-2 border-wf-primary shadow-sm hover:shadow-xl transition-all"
              >
                <div className="aspect-[16/9] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt={offer.alt}
                    className="w-full h-full object-cover transition-transform group-hover:scale-105"
                    src={offer.img}
                  />
                </div>
                <div className="p-8">
                  <div className="flex justify-between items-start mb-4">
                    <span className="bg-wf-primary text-white text-xs font-bold px-3 py-1 uppercase tracking-widest">
                      {offer.discount}
                    </span>
                    <span className="text-wf-on-surface-variant text-sm flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">
                        schedule
                      </span>{" "}
                      {offer.nights}
                    </span>
                  </div>
                  <h3
                    className="text-2xl mb-2 text-wf-on-surface"
                    style={serif}
                  >
                    {offer.title}
                  </h3>
                  <p className="text-wf-on-surface-variant text-sm mb-6">
                    {offer.description}
                  </p>
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="text-xs text-wf-on-surface-variant uppercase tracking-wider">
                        Starting from
                      </p>
                      <p className="text-xl font-bold text-wf-primary">
                        {offer.price}{" "}
                        <span className="text-xs font-normal">{offer.per}</span>
                      </p>
                    </div>
                    <button className="bg-wf-crimson text-white px-4 py-2 rounded-sm text-xs uppercase tracking-widest hover:opacity-90">
                      Book
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Journal */}
      <section className="py-24 md:py-32 bg-white">
        <div className="px-6 md:px-16 max-w-[1280px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-16">
            <div className="md:col-span-4">
              <span className="text-xs uppercase tracking-widest text-wf-primary font-bold">
                The Journal
              </span>
              <h2
                className="text-5xl mt-2 mb-8 leading-tight text-wf-on-surface"
                style={serif}
              >
                Travel Stories &amp; Insights
              </h2>
              <p className="text-lg text-wf-on-surface-variant mb-10">
                India is a diverse country that has something for everyone.
                Dive into our latest features for inspiration.
              </p>
              <a
                className="inline-block border-b border-wf-primary text-wf-primary uppercase tracking-widest pb-1 hover:opacity-70 transition-all text-xs"
                href="#"
              >
                Visit Full Journal
              </a>
            </div>
            <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-12">
              <article className="space-y-6">
                <div className="aspect-[4/3] bg-wf-beige overflow-hidden rounded-sm group shadow-md">
                  <div
                    className="w-full h-full bg-cover bg-center transition-transform duration-700 group-hover:scale-110"
                    style={{ backgroundImage: `url('${ANDAMAN_IMG}')` }}
                  />
                </div>
                <div>
                  <p className="text-xs text-wf-on-surface-variant uppercase tracking-widest mb-2">
                    5 Min Read • By Prajna Kar
                  </p>
                  <h3 className="text-2xl hover:text-wf-primary transition-colors cursor-pointer mb-3 text-wf-on-surface">
                    Why Choose Andaman For Honeymoon
                  </h3>
                  <p className="text-wf-on-surface-variant line-clamp-3">
                    If you are a sea lover and want to explore the glorious
                    seas and islands, Andamans is the place for you. Discover
                    the paradise of the east.
                  </p>
                </div>
              </article>
              <article className="space-y-6">
                <div className="aspect-[4/3] bg-wf-beige overflow-hidden rounded-sm group shadow-md">
                  <div
                    className="w-full h-full bg-cover bg-center transition-transform duration-700 group-hover:scale-110"
                    style={{ backgroundImage: `url('${BALI_IMG}')` }}
                  />
                </div>
                <div>
                  <p className="text-xs text-wf-on-surface-variant uppercase tracking-widest mb-2">
                    8 Min Read • By Prajna Kar
                  </p>
                  <h3 className="text-2xl hover:text-wf-primary transition-colors cursor-pointer mb-3 text-wf-on-surface">
                    Balinese Hinduism: Echoes Of Eternity
                  </h3>
                  <p className="text-wf-on-surface-variant line-clamp-3">
                    The spiritual heartbeat of Bali is unlike anywhere else.
                    Explore the sacred rituals and architectural marvels that
                    define the Island of the Gods.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-24 bg-wf-beige overflow-hidden">
        <div className="px-6 md:px-16 max-w-[1280px] mx-auto text-center mb-16">
          <h2 className="text-5xl text-wf-on-surface" style={serif}>
            What Our Travelers Say
          </h2>
        </div>
        <div className="flex wf-marquee whitespace-nowrap gap-8 w-max">
          {[...testimonials, ...testimonials].map((t, i) => (
            <figure
              key={`${t.name}-${i}`}
              className="min-w-[400px] bg-white p-10 border border-wf-outline-variant/30 rounded-sm shadow-sm"
            >
              <div className="flex gap-1 text-wf-orange mb-6">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <span
                    key={idx}
                    className="material-symbols-outlined is-filled"
                  >
                    star
                  </span>
                ))}
              </div>
              <blockquote className="italic whitespace-normal mb-8 text-lg">
                &ldquo;{t.quote}&rdquo;
              </blockquote>
              <figcaption className="flex items-center gap-4">
                <div className="w-12 h-12 bg-wf-primary/10 rounded-full flex items-center justify-center font-bold text-wf-primary">
                  {t.initials}
                </div>
                <div className="text-left">
                  <p className="text-sm">{t.name}</p>
                  <p className="text-xs text-wf-on-surface-variant">{t.city}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24 bg-wf-primary text-white text-center overflow-hidden relative">
        <div className="absolute inset-0 opacity-10">
          <div className="grid grid-cols-6 grid-rows-2 h-full gap-2">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="bg-white/20" />
            ))}
          </div>
        </div>
        <div className="relative z-10 px-6 max-w-3xl mx-auto">
          <h2 className="text-5xl mb-6" style={serif}>
            Ready to Start Your Adventure?
          </h2>
          <p className="text-lg mb-10 opacity-80">
            Pack your bags and get ready to travel with us. Explore new places,
            make memories, and discover the world beyond boundaries.
          </p>
          <button className="bg-white text-wf-primary px-12 py-4 uppercase tracking-widest rounded-full hover:bg-wf-beige transition-all scale-105 shadow-xl text-xs">
            Get In Touch
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-wf-surface-container-low border-t border-wf-outline-variant w-full pt-20 pb-10">
        <div className="max-w-[1280px] mx-auto px-6 md:px-16 grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Brand & Contact */}
          <div className="space-y-6">
            <div
              className="text-2xl text-wf-on-surface tracking-tight"
              style={serif}
            >
              Wayfind Trips
            </div>
            <p className="text-wf-on-surface-variant text-sm">
              Guided discovery and premium travel experiences tailored to your
              curiosity.
            </p>
            <div className="space-y-2">
              <p className="text-sm font-bold">Mumbai Office</p>
              <p className="text-sm text-wf-on-surface-variant">
                B-128, 1st Floor, Neptune Magnet Mall, Eastern Business
                District, Mumbai, 400078.
              </p>
            </div>
            <div className="flex gap-4">
              {[
                "social_leaderboard",
                "photo_camera",
                "alternate_email",
              ].map((icon) => (
                <a
                  key={icon}
                  className="w-10 h-10 flex items-center justify-center border border-wf-outline-variant rounded-sm hover:border-wf-primary transition-colors"
                  href="#"
                >
                  <span className="material-symbols-outlined text-sm">
                    {icon}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* Destinations */}
          <div>
            <h4 className="uppercase tracking-widest text-wf-primary mb-8 text-xs font-bold">
              Destinations
            </h4>
            <ul className="space-y-4 text-wf-on-surface-variant">
              {[
                "Andaman Islands",
                "Bali, Indonesia",
                "Luxury Honeymoon",
                "Cultural Tours",
              ].map((label) => (
                <li key={label}>
                  <a
                    className="hover:text-wf-primary transition-colors"
                    href="#"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="uppercase tracking-widest text-wf-primary mb-8 text-xs font-bold">
              Quick Links
            </h4>
            <ul className="space-y-4 text-wf-on-surface-variant">
              {["About Us", "Travel Journal", "Careers", "Guest Reviews"].map(
                (label) => (
                  <li key={label}>
                    <a
                      className="hover:text-wf-primary transition-colors"
                      href="#"
                    >
                      {label}
                    </a>
                  </li>
                ),
              )}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="uppercase tracking-widest text-wf-primary mb-8 text-xs font-bold">
              Support
            </h4>
            <ul className="space-y-4 text-wf-on-surface-variant mb-6">
              <li>
                <a
                  className="hover:text-wf-primary transition-colors font-bold"
                  href="tel:+917400013770"
                >
                  +91 7400013770
                </a>
              </li>
              <li>
                <a
                  className="hover:text-wf-primary transition-colors"
                  href="#"
                >
                  Contact Support
                </a>
              </li>
            </ul>
            <form className="relative">
              <input
                className="w-full bg-wf-surface border-b border-wf-outline-variant focus:outline-none focus:border-wf-primary py-2 text-sm placeholder:italic"
                placeholder="Email Newsletter"
                type="email"
              />
              <button
                type="submit"
                className="absolute right-0 top-1/2 -translate-y-1/2 text-wf-primary font-bold text-xs uppercase tracking-widest"
              >
                Sign Up
              </button>
            </form>
          </div>
        </div>
      </footer>
    </>
  );
}
