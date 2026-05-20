import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { money } from "@/lib/currency";
import { PageHeader, Card, Badge } from "@/components/ui";

type LineItem = { category: string; detail: string; amount: number };

function parseLines(s: string | null): LineItem[] {
  if (!s) return [];
  try {
    const arr = JSON.parse(s);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export default async function QuotationDiff({
  params,
}: {
  params: Promise<{ id: string; otherId: string }>;
}) {
  const { id, otherId } = await params;
  await requirePermission("quotation.create");

  const [a, b] = await Promise.all([
    prisma.quotation.findUnique({
      where: { id: otherId },
      include: { lead: true, itinerary: true },
    }),
    prisma.quotation.findUnique({
      where: { id },
      include: { lead: true, itinerary: true },
    }),
  ]);
  if (!a || !b) notFound();
  if (a.leadId !== b.leadId) notFound();

  const delta = b.total - a.total;
  const linesA = parseLines(a.lineItems);
  const linesB = parseLines(b.lineItems);

  // Build a union of category labels and pair amounts by index.
  const maxRows = Math.max(linesA.length, linesB.length);

  return (
    <div>
      <PageHeader
        eyebrow="Quotation"
        title="Compare two quotations"
        subtitle={`${b.lead.contactName} — comparing ${a.number} ↔ ${b.number}`}
        action={
          <Link
            href={`/quotations/${id}`}
            className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-zinc-50"
          >
            Back to {b.number}
          </Link>
        }
      />

      <Card className="mb-6">
        <div className="grid grid-cols-3 gap-4 text-sm">
          <Side q={a} />
          <div className="flex items-center justify-center">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                delta === 0
                  ? "bg-zinc-100 text-zinc-500"
                  : delta < 0
                    ? "bg-green-100 text-green-700"
                    : "bg-red-100 text-red-700"
              }`}
            >
              {delta === 0
                ? "Identical total"
                : delta < 0
                  ? `▼ ${money(-delta, b.currency, b.fxRate)} cheaper`
                  : `▲ +${money(delta, b.currency, b.fxRate)}`}
            </span>
          </div>
          <Side q={b} />
        </div>
      </Card>

      <Card className="mb-6">
        <div className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">
          Line items
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
                <th className="border-b border-line px-3 py-2">Category</th>
                <th className="border-b border-line px-3 py-2 text-right">
                  {a.number}
                </th>
                <th className="border-b border-line px-3 py-2 text-right">
                  {b.number}
                </th>
                <th className="border-b border-line px-3 py-2 text-right">
                  Δ
                </th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: maxRows }, (_, i) => {
                const la = linesA[i];
                const lb = linesB[i];
                const cat = la?.category ?? lb?.category ?? "—";
                const va = la?.amount ?? 0;
                const vb = lb?.amount ?? 0;
                const d = vb - va;
                return (
                  <tr key={i} className="border-b border-line/70">
                    <td className="px-3 py-2 text-foreground">
                      <div>{cat}</div>
                      <div className="text-[11px] text-muted">
                        {la?.detail ?? lb?.detail ?? ""}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right text-foreground">
                      {money(va, a.currency, a.fxRate)}
                    </td>
                    <td className="px-3 py-2 text-right text-foreground">
                      {money(vb, b.currency, b.fxRate)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right ${
                        d === 0
                          ? "text-muted"
                          : d < 0
                            ? "text-green-700"
                            : "text-red-600"
                      }`}
                    >
                      {d === 0
                        ? "—"
                        : (d < 0 ? "▼ " : "▲ +") +
                          money(Math.abs(d), b.currency, b.fxRate)}
                    </td>
                  </tr>
                );
              })}
              <tr>
                <td className="px-3 py-2 font-semibold text-foreground">
                  Grand total
                </td>
                <td className="px-3 py-2 text-right font-semibold">
                  {money(a.total, a.currency, a.fxRate)}
                </td>
                <td className="px-3 py-2 text-right font-semibold">
                  {money(b.total, b.currency, b.fxRate)}
                </td>
                <td
                  className={`px-3 py-2 text-right font-semibold ${
                    delta === 0
                      ? "text-muted"
                      : delta < 0
                        ? "text-green-700"
                        : "text-red-600"
                  }`}
                >
                  {delta === 0
                    ? "—"
                    : (delta < 0 ? "▼ " : "▲ +") +
                      money(Math.abs(delta), b.currency, b.fxRate)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Side({
  q,
}: {
  q: {
    number: string;
    status: string;
    total: number;
    currency: string;
    fxRate: number;
    validityDate: Date | null;
  };
}) {
  return (
    <div className="rounded-lg border border-line bg-background/40 p-4 text-center">
      <div className="text-[10px] uppercase tracking-wider text-muted">
        {q.number}
      </div>
      <div className="mt-1 font-display text-xl font-semibold text-foreground">
        {money(q.total, q.currency, q.fxRate)}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
        <Badge color={q.status === "accepted" ? "green" : "gray"}>
          {q.status.replace(/_/g, " ")}
        </Badge>
        {q.validityDate && (
          <span className="text-muted">
            valid {new Date(q.validityDate).toLocaleDateString("en-IN")}
          </span>
        )}
      </div>
    </div>
  );
}
