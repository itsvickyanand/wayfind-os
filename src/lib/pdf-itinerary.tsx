import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";

// ── Types ────────────────────────────────────────────────────────────────────

export type PdfBrand = {
  name: string;
  legalName: string;
  tagline: string;
  website: string;
  instagram: string;
  email: string;
  phone: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string | null;
  offices: { label: string; addressLines: string[] }[];
  awards: { label: string; count?: string; source?: string }[];
  seasonLabel: string;
};

export type PdfWayfinder = { name: string; phone: string } | null;

export type PdfService = {
  kind: string;
  title: string;
  description?: string | null;
  startTime?: string | null;
  durationMins?: number | null;
  vehicle?: string | null;
  vendor?: string | null;
  serviceClass?: string | null;
  pax?: number | null;
};

export type PdfStay = {
  sequence: number;
  hotelName: string | null;
  destinationName: string | null;
  nights: number;
  nightLabels: string; // "1st 2nd Nights"
  checkInLabel: string | null;
  roomCount: number;
  roomType: string | null;
  mealPlan: string | null;
  paxCount: number;
  selfBooked: boolean;
};

export type PdfDay = {
  dayNumber: number;
  date: string | null;
  dayTitle: string | null;
  destinationName: string;
  hotelName: string | null;
  estTravelHrs: number | null;
  narrativeBody: string; // morning/afternoon/evening concatenated
  highlights: string[];
  noteCallout: string | null;
  services: PdfService[];
};

export type PdfInclusion = { title: string; body: string };

export type PdfPolicy = { title: string; body: string };

export type PdfTestimonial = {
  clientName: string;
  body: string;
  rating: number;
  source: string | null;
};

export type ItineraryDocProps = {
  brand: PdfBrand;
  wayfinder: PdfWayfinder;
  tripId: string;
  referenceId: string | null;
  client: string;
  paxLabel: string;
  startDate: string; // "23 May 2026"
  endDate: string;   // "25 May 2026"
  durationLabel: string; // "2 Nights / 3 Days"
  destinationLabel: string; // "Andaman and Nicobar Islands"
  /** Hero image for the cover page — destination cover URL. Falls back to
   *  the solid-colour panel design if absent or fetch fails. */
  heroImageUrl?: string | null;
  /** Optional short tagline rendered over the hero, e.g. the trip's
   *  poetic subtitle from the generated itinerary. */
  heroTagline?: string | null;
  totalText: string;          // "19,330 /-"
  totalExGstText: string;     // "19,330 /- (excluding GST)"
  stays: PdfStay[];
  manifest: { dayLabel: string; dateLabel: string; services: PdfService[] }[];
  days: PdfDay[];
  inclusions: PdfInclusion[];
  exclusions: PdfInclusion[];
  policies: PdfPolicy[];
  testimonials: PdfTestimonial[];
};

// ── Styles ───────────────────────────────────────────────────────────────────

function makeStyles(brand: PdfBrand) {
  const PRIMARY = brand.primaryColor || "#1a2944";
  const ACCENT = brand.accentColor || "#f7941d";
  const INK = "#1a1714";
  const MUTED = "#6b6258";
  const LINE = "#e6e0d4";
  const SOFT = "#fff5e2";

  return {
    PRIMARY,
    ACCENT,
    INK,
    MUTED,
    LINE,
    SOFT,
    sheet: StyleSheet.create({
      page: {
        padding: 36,
        paddingBottom: 90,
        fontSize: 10,
        color: INK,
        fontFamily: "Helvetica",
        lineHeight: 1.4,
      },
      pageCover: {
        padding: 0,
        fontSize: 10,
        color: INK,
        fontFamily: "Helvetica",
      },
      // Top brand bar that appears on every interior page
      bar: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 30,
        flexDirection: "row",
      },
      barLeft: {
        flex: 2,
        backgroundColor: PRIMARY,
        paddingHorizontal: 18,
        justifyContent: "center",
      },
      barRight: {
        flex: 1,
        backgroundColor: ACCENT,
        paddingHorizontal: 18,
        justifyContent: "center",
        alignItems: "flex-end",
      },
      barLeftText: {
        fontSize: 10,
        color: "white",
        fontWeight: 700,
        letterSpacing: 2,
      },
      barRightText: {
        fontSize: 9,
        color: "white",
        fontWeight: 700,
        letterSpacing: 1.5,
      },
      footer: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: 50,
        flexDirection: "row",
      },
      footerLeft: {
        flex: 1.2,
        backgroundColor: PRIMARY,
        padding: 10,
        justifyContent: "center",
      },
      footerRight: {
        flex: 1,
        backgroundColor: ACCENT,
        padding: 10,
        justifyContent: "center",
      },
      footerText: {
        fontSize: 7.5,
        color: "white",
        textAlign: "center",
        lineHeight: 1.4,
      },
      // Section heading band — orange/cream bar with rounded title
      sectionBand: {
        backgroundColor: SOFT,
        paddingVertical: 7,
        paddingLeft: 14,
        borderLeftWidth: 4,
        borderLeftColor: ACCENT,
        marginTop: 14,
        marginBottom: 10,
      },
      sectionBandText: {
        fontSize: 12,
        color: PRIMARY,
        fontWeight: 700,
      },
      sectionContent: {
        paddingHorizontal: 4,
      },
      h1: { fontSize: 22, color: PRIMARY, fontWeight: 700, marginBottom: 6 },
      h2: { fontSize: 14, color: PRIMARY, fontWeight: 700, marginBottom: 4 },
      h3: { fontSize: 11, color: PRIMARY, fontWeight: 700 },
      muted: { fontSize: 9, color: MUTED },
      meta: { fontSize: 9, color: MUTED, marginBottom: 2 },
      body: { fontSize: 10, color: INK, marginBottom: 4 },
      pill: {
        backgroundColor: ACCENT,
        color: "white",
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 3,
        fontSize: 8,
        fontWeight: 700,
      },
      smallPill: {
        backgroundColor: SOFT,
        color: PRIMARY,
        paddingHorizontal: 5,
        paddingVertical: 1.5,
        borderRadius: 2,
        fontSize: 8,
        fontWeight: 700,
      },
      // Cover-specific
      coverTopBar: {
        backgroundColor: "white",
        paddingHorizontal: 36,
        paddingTop: 36,
      },
      coverHero: {
        fontSize: 64,
        color: INK,
        fontWeight: 700,
        letterSpacing: 1,
        marginTop: 4,
        marginBottom: 4,
      },
      coverHeroSub: {
        fontSize: 13,
        color: ACCENT,
        fontWeight: 700,
        letterSpacing: 1.5,
      },
      coverCompany: {
        fontSize: 10,
        color: INK,
        fontWeight: 700,
        letterSpacing: 1.5,
      },
      coverBlurb: {
        fontSize: 10,
        color: INK,
        marginTop: 16,
        lineHeight: 1.45,
        maxWidth: 280,
      },
      awardCard: {
        flexDirection: "column",
        alignItems: "center",
        marginLeft: 18,
      },
      coverHeroPanel: {
        backgroundColor: PRIMARY,
        marginTop: 24,
        paddingVertical: 60,
        paddingHorizontal: 36,
      },
      coverTagline: {
        fontSize: 11,
        color: "white",
        textAlign: "right",
        fontWeight: 700,
        letterSpacing: 1,
      },
      // ── Image-driven cover (NEW) ─────────────────────────────────────
      // Full-bleed photographic hero. Brand bar floats at top, headline
      // at bottom with a dark gradient strip for legibility.
      coverPhoto: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        height: 470, // ~55% of A4 portrait (842pt)
        backgroundColor: PRIMARY,
      },
      coverPhotoImg: {
        width: "100%",
        height: 470,
        objectFit: "cover",
      },
      coverPhotoScrim: {
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: 180,
        backgroundColor: "#000",
        opacity: 0.55,
      },
      coverPhotoBrand: {
        position: "absolute",
        top: 28,
        left: 36,
        right: 36,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
      },
      coverPhotoBrandText: {
        color: "white",
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: 2,
      },
      coverPhotoTitleBlock: {
        position: "absolute",
        bottom: 40,
        left: 36,
        right: 36,
      },
      coverPhotoEyebrow: {
        color: ACCENT,
        fontSize: 10,
        fontWeight: 700,
        letterSpacing: 3,
        marginBottom: 8,
      },
      coverPhotoTitle: {
        color: "white",
        fontSize: 42,
        fontWeight: 700,
        letterSpacing: 0.5,
        lineHeight: 1.05,
      },
      coverPhotoSubtitle: {
        color: "white",
        fontSize: 13,
        fontWeight: 400,
        marginTop: 10,
        maxWidth: 440,
        opacity: 0.9,
      },
      // Content below the hero — clean white card with trip details.
      coverPanel: {
        position: "absolute",
        top: 470,
        left: 0,
        right: 0,
        bottom: 0,
        padding: 36,
        backgroundColor: "white",
      },
      coverPanelRow: {
        flexDirection: "row",
        marginTop: 18,
      },
      coverTripBox: {
        marginTop: 24,
        marginHorizontal: 36,
        paddingTop: 16,
        flexDirection: "row",
      },
      coverTripBoxL: {
        flex: 2,
        borderRightWidth: 1,
        borderRightColor: LINE,
        paddingRight: 14,
      },
      coverTripBoxR: { flex: 1, paddingLeft: 16 },
      // Tables
      tableRow: {
        flexDirection: "row",
        borderBottomWidth: 0.5,
        borderBottomColor: LINE,
        paddingVertical: 6,
        alignItems: "flex-start",
      },
      tableHead: {
        flexDirection: "row",
        backgroundColor: SOFT,
        paddingVertical: 6,
        paddingHorizontal: 6,
      },
      tableHeadText: {
        fontSize: 9,
        color: PRIMARY,
        fontWeight: 700,
        letterSpacing: 0.5,
      },
      cellDay: { width: 70, paddingRight: 8 },
      cellService: { flex: 2, paddingRight: 8 },
      cellSpec: { flex: 1.4 },
      // Inclusion bullets
      inclLine: {
        flexDirection: "row",
        marginBottom: 8,
        alignItems: "flex-start",
      },
      inclDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: ACCENT,
        marginTop: 4,
        marginRight: 8,
      },
      // Day card
      dayCard: {
        flexDirection: "row",
        marginTop: 6,
        marginBottom: 14,
      },
      dayBadge: {
        width: 56,
        marginRight: 12,
        alignItems: "center",
        backgroundColor: SOFT,
        borderRadius: 4,
        paddingVertical: 8,
      },
      dayBadgeNum: {
        fontSize: 14,
        color: PRIMARY,
        fontWeight: 700,
      },
      dayBadgeLbl: {
        fontSize: 8,
        color: PRIMARY,
        fontWeight: 700,
        marginTop: 1,
      },
      dayBody: { flex: 1 },
      noteCallout: {
        backgroundColor: SOFT,
        borderLeftWidth: 3,
        borderLeftColor: ACCENT,
        padding: 8,
        marginTop: 6,
      },
      // Stay card
      stayCard: {
        borderWidth: 1,
        borderColor: LINE,
        borderRadius: 6,
        padding: 12,
        marginBottom: 10,
      },
      stayBadgeRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 4,
      },
      stayBadge: {
        backgroundColor: SOFT,
        color: PRIMARY,
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 3,
        fontSize: 9,
        fontWeight: 700,
        marginRight: 4,
      },
      // Testimonial card
      testimonialCard: {
        borderWidth: 1,
        borderColor: LINE,
        borderRadius: 6,
        padding: 12,
        marginBottom: 10,
        backgroundColor: "white",
      },
    }),
  };
}

// ── Shared chrome ────────────────────────────────────────────────────────────

function TopBar({ brand, styles }: { brand: PdfBrand; styles: ReturnType<typeof makeStyles> }) {
  return (
    <View style={styles.sheet.bar} fixed>
      <View style={styles.sheet.barLeft}>
        <Text style={styles.sheet.barLeftText}>{brand.legalName}</Text>
      </View>
      <View style={styles.sheet.barRight}>
        <Text style={styles.sheet.barRightText}>{brand.seasonLabel}</Text>
      </View>
    </View>
  );
}

function FooterBar({ brand, styles }: { brand: PdfBrand; styles: ReturnType<typeof makeStyles> }) {
  const office =
    brand.offices.find((o) => /mumbai|hq/i.test(o.label)) ?? brand.offices[0];
  return (
    <View style={styles.sheet.footer} fixed>
      <View style={styles.sheet.footerLeft}>
        <Text style={styles.sheet.footerText}>{office?.label ?? ""}</Text>
        {(office?.addressLines ?? []).map((l, i) => (
          <Text key={i} style={styles.sheet.footerText}>
            {l}
          </Text>
        ))}
      </View>
      <View style={styles.sheet.footerRight}>
        <Text style={styles.sheet.footerText}>TEL: {brand.phone}</Text>
        <Text style={styles.sheet.footerText}>WEBSITE: {brand.website}</Text>
        <Text style={styles.sheet.footerText}>EMAIL: {brand.email}</Text>
      </View>
    </View>
  );
}

function SectionBand({
  title,
  styles,
}: {
  title: string;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <View style={styles.sheet.sectionBand}>
      <Text style={styles.sheet.sectionBandText}>{title}</Text>
    </View>
  );
}

// ── Page: Cover ──────────────────────────────────────────────────────────────

function CoverPage({
  props,
  styles,
}: {
  props: ItineraryDocProps;
  styles: ReturnType<typeof makeStyles>;
}) {
  const {
    brand,
    wayfinder,
    tripId,
    client,
    paxLabel,
    startDate,
    endDate,
    durationLabel,
    destinationLabel,
    heroImageUrl,
    heroTagline,
  } = props;

  // Photographic cover — kicks in whenever we have a destination cover URL.
  // Falls back to the legacy text-only cover if the image is missing so
  // older itineraries still render cleanly.
  if (heroImageUrl) {
    return (
      <Page size="A4" style={styles.sheet.pageCover}>
        {/* HERO IMAGE — full bleed across the top 55% of the page */}
        <View style={styles.sheet.coverPhoto}>
          <Image src={heroImageUrl} style={styles.sheet.coverPhotoImg} />
          {/* Dark scrim at the bottom of the photo for headline legibility */}
          <View style={styles.sheet.coverPhotoScrim} />

          {/* Brand bar floats on the photo */}
          <View style={styles.sheet.coverPhotoBrand}>
            <Text style={styles.sheet.coverPhotoBrandText}>
              {brand.legalName.toUpperCase()}
            </Text>
            <Text style={styles.sheet.coverPhotoBrandText}>
              {brand.website.replace(/^https?:\/\//, "").toUpperCase()}
            </Text>
          </View>

          {/* Title block on the photo */}
          <View style={styles.sheet.coverPhotoTitleBlock}>
            <Text style={styles.sheet.coverPhotoEyebrow}>
              YOUR JOURNEY · #{tripId}
            </Text>
            <Text style={styles.sheet.coverPhotoTitle}>
              {(destinationLabel || "Your Journey").toUpperCase()}
            </Text>
            {heroTagline && (
              <Text style={styles.sheet.coverPhotoSubtitle}>{heroTagline}</Text>
            )}
          </View>
        </View>

        {/* WHITE PANEL — trip details below the hero */}
        <View style={styles.sheet.coverPanel}>
          {/* Headline row: client name + paxLabel + duration on one line */}
          <Text
            style={{
              fontSize: 16,
              color: styles.INK,
              fontWeight: 700,
            }}
          >
            For {client}
          </Text>
          <Text style={{ fontSize: 10, color: styles.MUTED, marginTop: 4 }}>
            {paxLabel} · {durationLabel}
          </Text>

          {/* Dates + Wayfinder row */}
          <View style={styles.sheet.coverPanelRow}>
            <View style={{ flex: 1.3 }}>
              <Text
                style={{
                  fontSize: 8,
                  color: styles.MUTED,
                  letterSpacing: 1.5,
                  fontWeight: 700,
                }}
              >
                DATES
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  color: styles.INK,
                  fontWeight: 700,
                  marginTop: 4,
                }}
              >
                {startDate} → {endDate}
              </Text>
              <Text
                style={{ fontSize: 9, color: styles.MUTED, marginTop: 2 }}
              >
                {durationLabel}
              </Text>
            </View>

            {wayfinder && (
              <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: styles.LINE, paddingLeft: 16 }}>
                <Text
                  style={{
                    fontSize: 8,
                    color: styles.MUTED,
                    letterSpacing: 1.5,
                    fontWeight: 700,
                  }}
                >
                  YOUR WAYFINDER
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: styles.INK,
                    fontWeight: 700,
                    marginTop: 4,
                  }}
                >
                  {wayfinder.name}
                </Text>
                <Text
                  style={{ fontSize: 9, color: styles.MUTED, marginTop: 2 }}
                >
                  {wayfinder.phone}
                </Text>
              </View>
            )}

            <View style={{ flex: 1, borderLeftWidth: 1, borderLeftColor: styles.LINE, paddingLeft: 16 }}>
              <Text
                style={{
                  fontSize: 8,
                  color: styles.MUTED,
                  letterSpacing: 1.5,
                  fontWeight: 700,
                }}
              >
                INVESTMENT
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  color: styles.INK,
                  fontWeight: 700,
                  marginTop: 4,
                }}
              >
                ₹ {props.totalText}
              </Text>
              <Text
                style={{ fontSize: 8, color: styles.MUTED, marginTop: 2 }}
              >
                {props.totalExGstText}
              </Text>
            </View>
          </View>

          {/* Awards strip — subtle, near the bottom */}
          {brand.awards.length > 0 && (
            <View
              style={{
                marginTop: 28,
                paddingTop: 16,
                borderTopWidth: 1,
                borderTopColor: styles.LINE,
                flexDirection: "row",
                justifyContent: "space-between",
              }}
            >
              {brand.awards.map((a, i) => (
                <View key={i} style={{ flexDirection: "row", alignItems: "center" }}>
                  <Text
                    style={{
                      fontSize: 22,
                      color: styles.ACCENT,
                      fontWeight: 700,
                      marginRight: 6,
                    }}
                  >
                    {a.count ?? "★★★★★"}
                  </Text>
                  <Text style={{ fontSize: 7, color: styles.MUTED, maxWidth: 90, lineHeight: 1.3 }}>
                    {a.source ?? a.label}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Office footer — small, anchored to bottom of panel */}
          <View
            style={{
              position: "absolute",
              left: 36,
              right: 36,
              bottom: 28,
              flexDirection: "row",
              justifyContent: "space-between",
            }}
          >
            {brand.offices.slice(0, 2).map((o, i) => (
              <View key={i} style={{ flex: 1, paddingRight: 12 }}>
                <Text
                  style={{ fontSize: 7, fontWeight: 700, color: styles.PRIMARY, letterSpacing: 1 }}
                >
                  {o.label.toUpperCase()}
                </Text>
                {o.addressLines.slice(0, 2).map((l, j) => (
                  <Text key={j} style={{ fontSize: 7.5, color: styles.MUTED, marginTop: 1 }}>
                    {l}
                  </Text>
                ))}
              </View>
            ))}
            <View style={{ flex: 1, alignItems: "flex-end" }}>
              <Text
                style={{ fontSize: 7, fontWeight: 700, color: styles.PRIMARY, letterSpacing: 1 }}
              >
                CONTACT
              </Text>
              <Text style={{ fontSize: 7.5, color: styles.MUTED, marginTop: 1 }}>
                {brand.email}
              </Text>
              <Text style={{ fontSize: 7.5, color: styles.MUTED, marginTop: 1 }}>
                {brand.phone}
              </Text>
            </View>
          </View>
        </View>
      </Page>
    );
  }

  // ── Fallback (no hero image) — legacy text-only cover ─────────────
  const heroWord = (destinationLabel || "")
    .split(/\s|&|and/i)[0]
    ?.toUpperCase() || "JOURNEY";
  return (
    <Page size="A4" style={styles.sheet.pageCover}>
      <View style={styles.sheet.coverTopBar}>
        <Text style={styles.sheet.coverCompany}>{brand.legalName}</Text>
        <Text style={styles.sheet.coverHero}>{heroWord}</Text>
        <Text style={styles.sheet.coverHeroSub}>
          {(destinationLabel || "").toUpperCase()}
        </Text>
        <View style={{ flexDirection: "row", marginTop: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sheet.coverBlurb}>{brand.tagline}</Text>
          </View>
          {brand.awards.length > 0 && (
            <View style={{ flexDirection: "row" }}>
              {brand.awards.map((a, i) => (
                <View key={i} style={styles.sheet.awardCard}>
                  <Text style={{ fontSize: 22, color: styles.ACCENT, fontWeight: 700 }}>
                    {a.count ?? "★★★★★"}
                  </Text>
                  <Text
                    style={{
                      fontSize: 7,
                      color: styles.MUTED,
                      textAlign: "center",
                      maxWidth: 80,
                      marginTop: 2,
                    }}
                  >
                    {a.source ?? a.label}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      <View style={styles.sheet.coverHeroPanel}>
        <Text style={styles.sheet.coverTagline}>{brand.tagline.toUpperCase()}</Text>
      </View>

      <View style={styles.sheet.coverTripBox}>
        <View style={styles.sheet.coverTripBoxL}>
          <Text style={{ fontSize: 9, color: styles.MUTED }}>
            Trip ID: <Text style={{ color: styles.ACCENT, fontWeight: 700 }}>#{tripId}</Text>
          </Text>
          <Text style={{ fontSize: 12, color: styles.INK, fontWeight: 700, marginTop: 4 }}>
            {client} · {paxLabel}
          </Text>
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 14 }}>
            <View>
              <Text style={{ fontSize: 8, color: styles.MUTED, letterSpacing: 1 }}>STARTS</Text>
              <Text style={{ fontSize: 11, fontWeight: 700, color: styles.INK }}>{startDate}</Text>
            </View>
            <View>
              <Text style={{ fontSize: 8, color: styles.MUTED, letterSpacing: 1 }}>ENDS</Text>
              <Text style={{ fontSize: 11, fontWeight: 700, color: styles.INK }}>
                {endDate} · {durationLabel}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.sheet.coverTripBoxR}>
          {wayfinder && (
            <>
              <Text style={{ fontSize: 9, color: styles.MUTED }}>Your Dedicated Wayfinder</Text>
              <Text style={{ fontSize: 12, color: styles.INK, fontWeight: 700, marginTop: 4 }}>
                {wayfinder.name}
              </Text>
              <Text style={{ fontSize: 10, color: styles.INK, marginTop: 2 }}>
                {wayfinder.phone}
              </Text>
            </>
          )}
        </View>
      </View>

      <View
        style={{
          marginTop: 32,
          paddingHorizontal: 36,
          flexDirection: "row",
          justifyContent: "space-between",
        }}
      >
        {brand.offices.map((o, i) => (
          <View key={i} style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ fontSize: 8, fontWeight: 700, color: styles.PRIMARY, letterSpacing: 1 }}>
              {o.label}
            </Text>
            {o.addressLines.map((l, j) => (
              <Text key={j} style={{ fontSize: 9, color: styles.MUTED, marginTop: 2 }}>
                {l}
              </Text>
            ))}
          </View>
        ))}
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 8, fontWeight: 700, color: styles.PRIMARY, letterSpacing: 1 }}>
            WEBSITE
          </Text>
          <Text style={{ fontSize: 9, color: styles.MUTED, marginTop: 2 }}>{brand.website}</Text>
        </View>
      </View>
    </Page>
  );
}

// ── Page: Welcome letter ────────────────────────────────────────────────────

function WelcomePage({
  props,
  styles,
}: {
  props: ItineraryDocProps;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Page size="A4" style={styles.sheet.page}>
      <TopBar brand={props.brand} styles={styles} />

      <View style={{ marginTop: 18 }}>
        <Text style={styles.sheet.body}>Dear {props.client},</Text>
        <Text style={[styles.sheet.body, { marginTop: 6 }]}>
          From all of us at {props.brand.name}, welcome.
        </Text>
        <Text style={[styles.sheet.body, { marginTop: 6 }]}>
          We&apos;ve prepared a carefully designed{" "}
          <Text style={{ fontWeight: 700 }}>quote for your upcoming trip</Text> — built
          to give you not just a holiday, but an experience worth remembering.
          Read it closely. If there&apos;s a detail you&apos;d like changed, tell us. We&apos;ll
          adjust it to fit your needs, because a trip this important deserves
          precision.
        </Text>
      </View>

      {/* Metadata grid */}
      <View style={{ marginTop: 22, flexDirection: "row", flexWrap: "wrap" }}>
        {[
          ["DESTINATION", props.destinationLabel],
          ["START DATE", props.startDate],
          ["DURATION", props.durationLabel],
          ["PAX", props.paxLabel],
          ["TRIP ID", props.tripId],
          ["REFERENCE ID", props.referenceId ?? "—"],
        ].map(([label, val], i) => (
          <View key={i} style={{ width: "33%", marginBottom: 14 }}>
            <Text style={{ fontSize: 8, color: styles.MUTED, letterSpacing: 1 }}>
              {label}
            </Text>
            <Text style={{ fontSize: 11, fontWeight: 700, color: styles.INK, marginTop: 2 }}>
              {val}
            </Text>
          </View>
        ))}
      </View>

      <SectionBand title="Quote Price" styles={styles} />
      <View
        style={{
          borderWidth: 1,
          borderColor: styles.LINE,
          padding: 12,
        }}
      >
        <Text style={{ fontSize: 9, color: styles.MUTED }}>Total (INR)</Text>
        <Text
          style={{
            fontSize: 22,
            color: styles.INK,
            fontWeight: 700,
            marginTop: 4,
          }}
        >
          {props.totalText}
        </Text>
        <Text style={{ fontSize: 8, color: styles.MUTED, marginTop: 2 }}>
          (excluding GST)
        </Text>
      </View>

      <FooterBar brand={props.brand} styles={styles} />
    </Page>
  );
}

// ── Page: Stays + Manifest table ────────────────────────────────────────────

function StaysPage({
  props,
  styles,
}: {
  props: ItineraryDocProps;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Page size="A4" style={styles.sheet.page}>
      <TopBar brand={props.brand} styles={styles} />

      <SectionBand title="Hotels / Accommodations" styles={styles} />
      {props.stays.map((s, i) => (
        <View key={i} style={styles.sheet.stayCard} wrap={false}>
          <View style={styles.sheet.stayBadgeRow}>
            <Text style={styles.sheet.stayBadge}>
              {ordinalSeq(s.sequence)} {s.nights > 1 ? "Nights" : "Night"} at{" "}
              {s.destinationName ?? "—"}
            </Text>
          </View>
          <Text style={{ fontSize: 11, fontWeight: 700, color: styles.PRIMARY, marginTop: 2 }}>
            {s.selfBooked ? "Self Booked" : s.hotelName ?? "Hotel to be confirmed"}
          </Text>
          {s.checkInLabel && (
            <Text style={{ fontSize: 9, color: styles.MUTED, marginTop: 2 }}>
              Check-in on {s.checkInLabel}
            </Text>
          )}
          <View
            style={{
              flexDirection: "row",
              marginTop: 8,
              borderTopWidth: 0.5,
              borderTopColor: styles.LINE,
              paddingTop: 6,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 8, color: styles.MUTED, letterSpacing: 1 }}>ROOMS</Text>
              <Text style={{ fontSize: 10, fontWeight: 700, color: styles.INK, marginTop: 2 }}>
                {s.roomCount} {s.roomType ?? "None"}
              </Text>
              <Text style={{ fontSize: 8, color: styles.MUTED }}>{s.paxCount} Pax</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 8, color: styles.MUTED, letterSpacing: 1 }}>
                MEAL PLAN
              </Text>
              <Text style={{ fontSize: 10, fontWeight: 700, color: styles.INK, marginTop: 2 }}>
                {s.mealPlan ?? "—"}
              </Text>
            </View>
          </View>
        </View>
      ))}

      <SectionBand title="Transportation and Activities" styles={styles} />
      <View style={styles.sheet.tableHead}>
        <Text style={[styles.sheet.tableHeadText, { width: 70 }]}>Day</Text>
        <Text style={[styles.sheet.tableHeadText, { flex: 2 }]}>Service</Text>
        <Text style={[styles.sheet.tableHeadText, { flex: 1.4 }]}> </Text>
      </View>
      {props.manifest.map((row, ri) =>
        row.services.map((s, si) => (
          <View key={`${ri}-${si}`} style={styles.sheet.tableRow} wrap={false}>
            <View style={styles.sheet.cellDay}>
              {si === 0 ? (
                <>
                  <Text style={{ fontSize: 9, fontWeight: 700, color: styles.PRIMARY }}>
                    {row.dayLabel}
                  </Text>
                  <Text style={{ fontSize: 8, color: styles.MUTED, marginTop: 2 }}>
                    {row.dateLabel}
                  </Text>
                </>
              ) : null}
            </View>
            <View style={styles.sheet.cellService}>
              <Text style={{ fontSize: 9.5, color: styles.INK }}>{s.title}</Text>
              {s.description && (
                <Text style={{ fontSize: 8, color: styles.MUTED, marginTop: 1 }}>
                  {s.description}
                </Text>
              )}
            </View>
            <View style={styles.sheet.cellSpec}>
              <Text style={{ fontSize: 9, color: styles.INK }}>
                {serviceSpec(s)}
              </Text>
              {s.startTime && (
                <Text style={{ fontSize: 8, color: styles.MUTED }}>
                  Starts: {s.startTime}
                  {typeof s.pax === "number" ? ` · ${s.pax} Adults` : ""}
                </Text>
              )}
            </View>
          </View>
        )),
      )}

      <FooterBar brand={props.brand} styles={styles} />
    </Page>
  );
}

// ── Pages: Day-Wise itinerary ────────────────────────────────────────────────

function DayWisePages({
  props,
  styles,
}: {
  props: ItineraryDocProps;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Page size="A4" style={styles.sheet.page}>
      <TopBar brand={props.brand} styles={styles} />
      <SectionBand title="Day Wise Itinerary" styles={styles} />

      {props.days.map((d) => (
        <View key={d.dayNumber} style={styles.sheet.dayCard} wrap={false}>
          <View style={styles.sheet.dayBadge}>
            <Text style={styles.sheet.dayBadgeNum}>{ordinal(d.dayNumber)}</Text>
            <Text style={styles.sheet.dayBadgeLbl}>Day</Text>
          </View>
          <View style={styles.sheet.dayBody}>
            {d.date && (
              <Text style={{ fontSize: 9, color: styles.MUTED }}>{d.date}</Text>
            )}
            <Text
              style={{ fontSize: 12, color: styles.PRIMARY, fontWeight: 700, marginTop: 2 }}
            >
              {d.dayTitle || `${d.destinationName}`}
            </Text>
            {d.estTravelHrs != null && (
              <Text style={{ fontSize: 8, color: styles.MUTED, marginTop: 1 }}>
                Est. Travel Time: {d.estTravelHrs} hrs
              </Text>
            )}
            <Text style={[styles.sheet.body, { marginTop: 6 }]}>
              {d.narrativeBody}
            </Text>
            {d.highlights.length > 0 && (
              <View style={{ marginTop: 6 }}>
                <Text
                  style={{ fontSize: 9, color: styles.PRIMARY, fontWeight: 700 }}
                >
                  Highlights:
                </Text>
                {d.highlights.map((h, i) => (
                  <Text
                    key={i}
                    style={{ fontSize: 9, color: styles.INK, marginTop: 1 }}
                  >
                    • {h}
                  </Text>
                ))}
              </View>
            )}
            {d.noteCallout && (
              <View style={styles.sheet.noteCallout}>
                <Text style={{ fontSize: 9, color: styles.INK }}>
                  <Text style={{ fontWeight: 700 }}>Note: </Text>
                  {d.noteCallout}
                </Text>
              </View>
            )}
          </View>
        </View>
      ))}

      <FooterBar brand={props.brand} styles={styles} />
    </Page>
  );
}

// ── Page: Inclusions / Exclusions ────────────────────────────────────────────

function InclusionsPage({
  props,
  styles,
}: {
  props: ItineraryDocProps;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Page size="A4" style={styles.sheet.page}>
      <TopBar brand={props.brand} styles={styles} />

      <SectionBand title="Inclusions / Exclusions" styles={styles} />

      <Text
        style={{
          fontSize: 10,
          color: styles.PRIMARY,
          fontWeight: 700,
          marginBottom: 6,
          borderBottomWidth: 1,
          borderBottomColor: styles.ACCENT,
          paddingBottom: 2,
          alignSelf: "flex-start",
        }}
      >
        Inclusions
      </Text>
      {props.inclusions.map((it, i) => (
        <View key={i} style={styles.sheet.inclLine}>
          <View style={styles.sheet.inclDot} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10, color: styles.INK, fontWeight: 700 }}>
              {it.title}
            </Text>
            {it.body && (
              <Text style={{ fontSize: 9, color: styles.MUTED, marginTop: 1 }}>
                {it.body}
              </Text>
            )}
          </View>
        </View>
      ))}

      <Text
        style={{
          fontSize: 10,
          color: styles.PRIMARY,
          fontWeight: 700,
          marginTop: 8,
          marginBottom: 6,
          borderBottomWidth: 1,
          borderBottomColor: styles.ACCENT,
          paddingBottom: 2,
          alignSelf: "flex-start",
        }}
      >
        Exclusions
      </Text>
      {props.exclusions.map((it, i) => (
        <View key={i} style={styles.sheet.inclLine}>
          <View style={styles.sheet.inclDot} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10, color: styles.INK, fontWeight: 700 }}>
              {it.title}
            </Text>
            {it.body && (
              <Text style={{ fontSize: 9, color: styles.MUTED, marginTop: 1 }}>
                {it.body}
              </Text>
            )}
          </View>
        </View>
      ))}

      <FooterBar brand={props.brand} styles={styles} />
    </Page>
  );
}

// ── Page: Terms & Conditions ─────────────────────────────────────────────────

function PoliciesPage({
  props,
  styles,
}: {
  props: ItineraryDocProps;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Page size="A4" style={styles.sheet.page}>
      <TopBar brand={props.brand} styles={styles} />
      <SectionBand title="Terms and Conditions" styles={styles} />

      <Text style={{ fontSize: 12, color: styles.PRIMARY, fontWeight: 700, marginBottom: 4 }}>
        TERMS &amp; CONDITIONS
      </Text>

      {props.policies.map((p, i) => (
        <View key={i} style={{ marginBottom: 10 }} wrap={false}>
          <Text
            style={{
              fontSize: 10,
              color: styles.PRIMARY,
              fontWeight: 700,
              marginBottom: 2,
              letterSpacing: 0.5,
            }}
          >
            {p.title.toUpperCase()}
          </Text>
          {p.body.split(/\n\n+/).map((para, j) => (
            <Text key={j} style={{ fontSize: 9, color: styles.INK, marginBottom: 4 }}>
              {para}
            </Text>
          ))}
        </View>
      ))}

      <FooterBar brand={props.brand} styles={styles} />
    </Page>
  );
}

// ── Page: Testimonials ───────────────────────────────────────────────────────

function TestimonialsPage({
  props,
  styles,
}: {
  props: ItineraryDocProps;
  styles: ReturnType<typeof makeStyles>;
}) {
  return (
    <Page size="A4" style={styles.sheet.page}>
      <TopBar brand={props.brand} styles={styles} />
      <View style={{ marginTop: 18, alignItems: "center" }}>
        <Text
          style={{
            fontSize: 36,
            color: styles.ACCENT,
            fontWeight: 700,
            letterSpacing: 2,
          }}
        >
          REVIEWS
        </Text>
        <Text style={{ fontSize: 10, color: styles.MUTED, marginTop: 2 }}>
          What our travellers say
        </Text>
      </View>
      <View style={{ marginTop: 18 }}>
        {props.testimonials.map((t, i) => (
          <View key={i} style={styles.sheet.testimonialCard} wrap={false}>
            <Text style={{ fontSize: 9, color: styles.MUTED, marginBottom: 2 }}>
              Review by {t.clientName}
              {t.source ? ` · ${t.source}` : ""}
            </Text>
            <Text style={{ fontSize: 10, color: styles.INK, lineHeight: 1.5 }}>
              &ldquo;{t.body}&rdquo;
            </Text>
            <Text style={{ fontSize: 11, color: styles.ACCENT, marginTop: 4 }}>
              {"★".repeat(Math.max(1, Math.min(5, t.rating)))}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 14, alignItems: "center" }}>
        <Text style={{ fontSize: 9, color: styles.MUTED }}>
          Follow us on Instagram — {props.brand.instagram}
        </Text>
      </View>
      <FooterBar brand={props.brand} styles={styles} />
    </Page>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
function ordinalSeq(n: number) {
  // "1st", "2nd", "3rd" — bare prefix for badges
  return ordinal(n);
}

function serviceSpec(s: PdfService) {
  if (s.vehicle) return s.vehicle;
  if (s.vendor) {
    const parts = [s.vendor, s.serviceClass].filter(Boolean) as string[];
    const tail = s.durationMins
      ? ` - ${formatDuration(s.durationMins)}`
      : "";
    return `${parts.join(": ")}${tail}`;
  }
  return "";
}

function formatDuration(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h} hr ${m} mins`;
  if (h) return `${h} hr`;
  return `${m} mins`;
}

// ── Document root ───────────────────────────────────────────────────────────

export function ItineraryDoc(props: ItineraryDocProps) {
  const styles = makeStyles(props.brand);
  return (
    <Document>
      {CoverPage({ props, styles })}
      {WelcomePage({ props, styles })}
      {StaysPage({ props, styles })}
      {DayWisePages({ props, styles })}
      {InclusionsPage({ props, styles })}
      {PoliciesPage({ props, styles })}
      {TestimonialsPage({ props, styles })}
    </Document>
  );
}
