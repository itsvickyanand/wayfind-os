import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
} from "@react-pdf/renderer";

const BRAND = "#c8102e";
const INK = "#1a1714";
const MUTED = "#6b6258";
const LINE = "#e9e2d7";

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontSize: 10,
    color: INK,
    fontFamily: "Helvetica",
  },
  headerBar: {
    borderBottomWidth: 3,
    borderBottomColor: BRAND,
    paddingBottom: 10,
    marginBottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  brand: { fontSize: 18, color: BRAND, fontWeight: 700 },
  brandSub: { fontSize: 8, color: MUTED, marginTop: 2 },
  h1: { fontSize: 20, marginBottom: 4 },
  meta: { fontSize: 9, color: MUTED, marginTop: 2 },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  pill: {
    fontSize: 8,
    color: "white",
    backgroundColor: BRAND,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  section: { marginTop: 12, marginBottom: 6 },
  dayBlock: {
    borderLeftWidth: 3,
    borderLeftColor: BRAND,
    paddingLeft: 10,
    marginBottom: 10,
  },
  dayTitle: { fontSize: 12, marginBottom: 2 },
  daySub: { fontSize: 9, color: MUTED, marginBottom: 4 },
  slotRow: { flexDirection: "row", marginBottom: 2 },
  slotLabel: { width: 60, color: MUTED, fontSize: 9 },
  slotText: { flex: 1, fontSize: 9 },
  table: { marginTop: 10 },
  tHead: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: INK,
    paddingBottom: 4,
    marginBottom: 4,
  },
  tCell: { flex: 1, fontSize: 9 },
  tCellRight: { flex: 1, fontSize: 9, textAlign: "right" },
  totalsBox: { marginTop: 12, marginLeft: "auto", width: 240 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  grandTotalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: INK,
    marginTop: 4,
  },
  grandTotal: { fontSize: 14, color: BRAND },
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    fontSize: 8,
    color: MUTED,
    borderTopWidth: 1,
    borderTopColor: LINE,
    paddingTop: 6,
  },
  hr: { borderBottomWidth: 1, borderBottomColor: LINE, marginVertical: 6 },
});

const COMPANY_NAME = "Red Letter Holidays Pvt. Ltd.";
const COMPANY_ADDR = "M3M Cosmopolitan, Sector-66, Gurugram, Haryana, India";

function Header() {
  return (
    <View style={styles.headerBar}>
      <View>
        <Text style={styles.brand}>{COMPANY_NAME}</Text>
        <Text style={styles.brandSub}>{COMPANY_ADDR}</Text>
      </View>
      <Text style={styles.brandSub}>Bespoke Journeys</Text>
    </View>
  );
}

function Footer({ note }: { note?: string }) {
  return (
    <Text style={styles.footer} fixed>
      {note ?? "Prices indicative; subject to availability at booking time."} —{" "}
      © {COMPANY_NAME}
    </Text>
  );
}

// ── Itinerary ───────────────────────────────────────────────────────────────

export type ItineraryPdfDay = {
  dayNumber: number;
  destinationName: string;
  hotelName: string | null;
  morning: string;
  afternoon: string;
  evening: string;
  meals: string;
  notes: string;
};

export function ItineraryPdf({
  title,
  client,
  pax,
  version,
  totalText,
  days,
}: {
  title: string;
  client: string;
  pax: string;
  version: number;
  totalText: string;
  days: ItineraryPdfDay[];
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Header />
        <Text style={styles.h1}>{title}</Text>
        <Text style={styles.meta}>
          Prepared for {client} · {pax} · Version {version}
        </Text>

        <View
          style={{
            backgroundColor: "#f7f3eb",
            padding: 10,
            marginTop: 12,
            marginBottom: 16,
            borderRadius: 4,
            alignItems: "flex-end",
          }}
        >
          <Text style={{ fontSize: 8, color: MUTED }}>
            Estimated Package Price
          </Text>
          <Text style={{ fontSize: 18, color: BRAND }}>{totalText}</Text>
        </View>

        {days.map((d) => (
          <View key={d.dayNumber} style={styles.dayBlock} wrap={false}>
            <Text style={styles.dayTitle}>
              Day {d.dayNumber}
              {d.destinationName ? ` — ${d.destinationName}` : ""}
            </Text>
            {d.hotelName ? (
              <Text style={styles.daySub}>Stay: {d.hotelName}</Text>
            ) : null}
            {d.morning ? (
              <View style={styles.slotRow}>
                <Text style={styles.slotLabel}>Morning</Text>
                <Text style={styles.slotText}>{d.morning}</Text>
              </View>
            ) : null}
            {d.afternoon ? (
              <View style={styles.slotRow}>
                <Text style={styles.slotLabel}>Afternoon</Text>
                <Text style={styles.slotText}>{d.afternoon}</Text>
              </View>
            ) : null}
            {d.evening ? (
              <View style={styles.slotRow}>
                <Text style={styles.slotLabel}>Evening</Text>
                <Text style={styles.slotText}>{d.evening}</Text>
              </View>
            ) : null}
            {d.meals ? (
              <Text style={styles.daySub}>Meals: {d.meals}</Text>
            ) : null}
            {d.notes ? <Text style={styles.daySub}>Note: {d.notes}</Text> : null}
          </View>
        ))}

        <Footer />
      </Page>
    </Document>
  );
}

// ── Quotation ───────────────────────────────────────────────────────────────

export type QuotationPdfLine = { category: string; detail: string; amount: string };

export function QuotationPdf({
  number,
  client,
  contactEmail,
  contactPhone,
  validity,
  lineItems,
  subtotalText,
  discountText,
  taxText,
  grandTotalText,
  currency,
}: {
  number: string;
  client: string;
  contactEmail: string;
  contactPhone: string;
  validity: string;
  lineItems: QuotationPdfLine[];
  subtotalText: string;
  discountText: string | null;
  taxText: string;
  grandTotalText: string;
  currency: string;
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Header />
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <View>
            <Text style={{ fontSize: 9, color: MUTED }}>QUOTATION</Text>
            <Text style={{ fontSize: 14 }}>{number}</Text>
            <Text style={{ fontSize: 9, color: MUTED }}>
              Valid until {validity} · Currency: {currency}
            </Text>
          </View>
          <View>
            <Text style={{ fontSize: 8, color: MUTED }}>BILL TO</Text>
            <Text style={{ fontSize: 11 }}>{client}</Text>
            <Text style={{ fontSize: 9, color: MUTED }}>{contactEmail}</Text>
            <Text style={{ fontSize: 9, color: MUTED }}>{contactPhone}</Text>
          </View>
        </View>

        <View style={styles.tHead}>
          <Text style={[styles.tCell, { flex: 2 }]}>Category</Text>
          <Text style={[styles.tCell, { flex: 3 }]}>Detail</Text>
          <Text style={styles.tCellRight}>Amount</Text>
        </View>
        {lineItems.map((li, i) => (
          <View
            key={i}
            style={{
              flexDirection: "row",
              paddingVertical: 4,
              borderBottomWidth: 1,
              borderBottomColor: LINE,
            }}
          >
            <Text style={[styles.tCell, { flex: 2 }]}>{li.category}</Text>
            <Text style={[styles.tCell, { flex: 3, color: MUTED }]}>
              {li.detail}
            </Text>
            <Text style={styles.tCellRight}>{li.amount}</Text>
          </View>
        ))}

        <View style={styles.totalsBox}>
          <View style={styles.totalRow}>
            <Text style={{ color: MUTED }}>Subtotal</Text>
            <Text>{subtotalText}</Text>
          </View>
          {discountText ? (
            <View style={styles.totalRow}>
              <Text style={{ color: MUTED }}>Discount</Text>
              <Text>− {discountText}</Text>
            </View>
          ) : null}
          <View style={styles.totalRow}>
            <Text style={{ color: MUTED }}>GST</Text>
            <Text>{taxText}</Text>
          </View>
          <View style={styles.grandTotalRow}>
            <Text>Grand Total</Text>
            <Text style={styles.grandTotal}>{grandTotalText}</Text>
          </View>
        </View>

        <Footer note="Payment: 25% advance · 50% before travel · 25% before departure." />
      </Page>
    </Document>
  );
}

// ── Purchase Order ──────────────────────────────────────────────────────────

export function PurchaseOrderPdf({
  poNumber,
  issuedDate,
  supplierName,
  supplierContact,
  supplierEmail,
  supplierPhone,
  service,
  description,
  fromDate,
  toDate,
  costTotal,
  guestName,
  gstin,
  bookingRef,
}: {
  poNumber: string;
  issuedDate: string;
  supplierName: string;
  supplierContact: string | null;
  supplierEmail: string | null;
  supplierPhone: string | null;
  service: string;
  description: string;
  fromDate: string | null;
  toDate: string | null;
  costTotal: string;
  guestName: string;
  gstin: string | null;
  bookingRef: string;
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Header />
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <View>
            <Text style={{ fontSize: 14 }}>PURCHASE ORDER</Text>
            <Text style={{ fontSize: 10 }}>{poNumber}</Text>
            <Text style={{ fontSize: 9, color: MUTED }}>
              Issued: {issuedDate}
            </Text>
            {gstin ? (
              <Text style={{ fontSize: 9, color: MUTED }}>GSTIN: {gstin}</Text>
            ) : null}
          </View>
          <View>
            <Text style={{ fontSize: 8, color: MUTED }}>SUPPLIER</Text>
            <Text style={{ fontSize: 11 }}>{supplierName}</Text>
            {supplierContact ? (
              <Text style={{ fontSize: 9, color: MUTED }}>
                {supplierContact}
              </Text>
            ) : null}
            {supplierEmail ? (
              <Text style={{ fontSize: 9, color: MUTED }}>{supplierEmail}</Text>
            ) : null}
            {supplierPhone ? (
              <Text style={{ fontSize: 9, color: MUTED }}>{supplierPhone}</Text>
            ) : null}
          </View>
        </View>

        <Text style={{ fontSize: 9, color: MUTED, marginBottom: 4 }}>
          Booking ref: {bookingRef} · Guest: {guestName}
        </Text>

        <View style={styles.tHead}>
          <Text style={[styles.tCell, { flex: 1 }]}>Service</Text>
          <Text style={[styles.tCell, { flex: 3 }]}>Description</Text>
          <Text style={[styles.tCell, { flex: 1 }]}>Dates</Text>
          <Text style={styles.tCellRight}>Cost</Text>
        </View>
        <View
          style={{
            flexDirection: "row",
            paddingVertical: 4,
            borderBottomWidth: 1,
            borderBottomColor: LINE,
          }}
        >
          <Text style={[styles.tCell, { flex: 1, textTransform: "capitalize" }]}>
            {service}
          </Text>
          <Text style={[styles.tCell, { flex: 3, color: MUTED }]}>
            {description}
          </Text>
          <Text style={[styles.tCell, { flex: 1 }]}>
            {fromDate
              ? `${fromDate}${toDate ? ` → ${toDate}` : ""}`
              : "—"}
          </Text>
          <Text style={styles.tCellRight}>{costTotal}</Text>
        </View>

        <View style={styles.totalsBox}>
          <View style={styles.grandTotalRow}>
            <Text>Total payable to supplier</Text>
            <Text style={styles.grandTotal}>{costTotal}</Text>
          </View>
        </View>

        <View style={{ marginTop: 24 }}>
          <Text style={{ fontSize: 9, color: MUTED, marginBottom: 4 }}>
            Payment terms
          </Text>
          <Text style={{ fontSize: 9 }}>
            Net 30 unless otherwise agreed. Invoice to be raised against this PO
            number quoting the booking reference.
          </Text>
        </View>

        <View style={{ marginTop: 24, flexDirection: "row", gap: 40 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 9, color: MUTED }}>For supplier</Text>
            <View
              style={{
                marginTop: 30,
                borderTopWidth: 1,
                borderTopColor: INK,
              }}
            />
            <Text style={{ fontSize: 8, color: MUTED, marginTop: 2 }}>
              Authorised signature & stamp
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 9, color: MUTED }}>
              For Red Letter Holidays
            </Text>
            <View
              style={{
                marginTop: 30,
                borderTopWidth: 1,
                borderTopColor: INK,
              }}
            />
            <Text style={{ fontSize: 8, color: MUTED, marginTop: 2 }}>
              Operations · authorised signatory
            </Text>
          </View>
        </View>

        <Footer note="This PO is governed by the master service agreement between Red Letter Holidays and the supplier." />
      </Page>
    </Document>
  );
}

// ── Invoice ─────────────────────────────────────────────────────────────────

export function InvoicePdf({
  number,
  kind,
  date,
  client,
  contactEmail,
  contactPhone,
  taxableValue,
  cgst,
  sgst,
  igst,
  rate,
  total,
  paid,
  balance,
  gstin,
  currency,
}: {
  number: string;
  kind: "invoice" | "proforma" | "credit";
  date: string;
  client: string;
  contactEmail: string;
  contactPhone: string;
  taxableValue: string;
  cgst: string | null;
  sgst: string | null;
  igst: string | null;
  rate: number;
  total: string;
  paid: string | null;
  balance: string | null;
  gstin: string | null;
  currency: string;
}) {
  const title =
    kind === "proforma"
      ? "PROFORMA INVOICE"
      : kind === "credit"
        ? "CREDIT NOTE"
        : "TAX INVOICE";
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Header />
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 16,
          }}
        >
          <View>
            <Text style={{ fontSize: 14 }}>{title}</Text>
            <Text style={{ fontSize: 10 }}>{number}</Text>
            <Text style={{ fontSize: 9, color: MUTED }}>
              Date: {date} · Currency: {currency}
            </Text>
            {gstin ? (
              <Text style={{ fontSize: 9, color: MUTED }}>GSTIN: {gstin}</Text>
            ) : null}
          </View>
          <View>
            <Text style={{ fontSize: 8, color: MUTED }}>BILL TO</Text>
            <Text style={{ fontSize: 11 }}>{client}</Text>
            <Text style={{ fontSize: 9, color: MUTED }}>{contactEmail}</Text>
            <Text style={{ fontSize: 9, color: MUTED }}>{contactPhone}</Text>
          </View>
        </View>

        <View style={styles.tHead}>
          <Text style={[styles.tCell, { flex: 3 }]}>Description</Text>
          <Text style={[styles.tCell, { flex: 1 }]}>SAC</Text>
          <Text style={styles.tCellRight}>Amount</Text>
        </View>
        <View
          style={{
            flexDirection: "row",
            paddingVertical: 4,
            borderBottomWidth: 1,
            borderBottomColor: LINE,
          }}
        >
          <Text style={[styles.tCell, { flex: 3 }]}>Travel package</Text>
          <Text style={[styles.tCell, { flex: 1 }]}>998552</Text>
          <Text style={styles.tCellRight}>{taxableValue}</Text>
        </View>

        <View style={styles.totalsBox}>
          <View style={styles.totalRow}>
            <Text style={{ color: MUTED }}>Taxable Value</Text>
            <Text>{taxableValue}</Text>
          </View>
          {igst ? (
            <View style={styles.totalRow}>
              <Text style={{ color: MUTED }}>{`IGST @ ${rate}%`}</Text>
              <Text>{igst}</Text>
            </View>
          ) : (
            <>
              {cgst ? (
                <View style={styles.totalRow}>
                  <Text style={{ color: MUTED }}>{`CGST @ ${rate / 2}%`}</Text>
                  <Text>{cgst}</Text>
                </View>
              ) : null}
              {sgst ? (
                <View style={styles.totalRow}>
                  <Text style={{ color: MUTED }}>{`SGST @ ${rate / 2}%`}</Text>
                  <Text>{sgst}</Text>
                </View>
              ) : null}
            </>
          )}
          <View style={styles.grandTotalRow}>
            <Text>Total</Text>
            <Text style={styles.grandTotal}>{total}</Text>
          </View>
          {paid ? (
            <>
              <View style={styles.totalRow}>
                <Text style={{ color: MUTED }}>Paid</Text>
                <Text>{paid}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={{ color: MUTED }}>Balance Due</Text>
                <Text>{balance}</Text>
              </View>
            </>
          ) : null}
        </View>

        <Footer note="Subject to Gurugram jurisdiction. E&OE." />
      </Page>
    </Document>
  );
}
