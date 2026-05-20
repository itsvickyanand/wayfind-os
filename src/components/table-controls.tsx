import Link from "next/link";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";

export type SortDir = "asc" | "desc";

export type TableQuery = {
  page: number;
  perPage: number;
  sort: string | null;
  dir: SortDir;
};

export function parseTableQuery(
  sp: Record<string, string | string[] | undefined>,
  defaults: { sort?: string; dir?: SortDir; perPage?: number } = {},
): TableQuery {
  const page = Math.max(1, Number(sp.page ?? 1));
  const perPage = Number(sp.perPage ?? defaults.perPage ?? 20);
  const sort = (sp.sort as string) ?? defaults.sort ?? null;
  const dir: SortDir =
    sp.dir === "asc" || sp.dir === "desc"
      ? (sp.dir as SortDir)
      : (defaults.dir ?? "desc");
  return { page, perPage, sort, dir };
}

function makeHref(
  basePath: string,
  current: Record<string, string | string[] | undefined>,
  patch: Record<string, string | number | null | undefined>,
) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(current)) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) params.set(k, v[0]);
    else params.set(k, v);
  }
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === undefined || v === "") params.delete(k);
    else params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function SortableTh({
  field,
  label,
  basePath,
  query,
  searchParams,
}: {
  field: string;
  label: string;
  basePath: string;
  query: TableQuery;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const active = query.sort === field;
  const nextDir: SortDir = active && query.dir === "asc" ? "desc" : "asc";
  return (
    <th className="border-b border-line bg-zinc-50/60 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
      <Link
        href={makeHref(basePath, searchParams, {
          sort: field,
          dir: nextDir,
          page: 1,
        })}
        className="inline-flex items-center gap-1 hover:text-foreground"
      >
        {label}
        {active ? (
          query.dir === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" />
        )}
      </Link>
    </th>
  );
}

export function TablePager({
  basePath,
  query,
  total,
  searchParams,
}: {
  basePath: string;
  query: TableQuery;
  total: number;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const totalPages = Math.max(1, Math.ceil(total / query.perPage));
  const first = (query.page - 1) * query.perPage + 1;
  const last = Math.min(total, query.page * query.perPage);

  return (
    <div className="mt-4 flex items-center justify-between text-xs text-muted">
      <span>
        {total === 0 ? "0 results" : `${first}–${last} of ${total}`}
      </span>
      <div className="flex items-center gap-2">
        {query.page > 1 ? (
          <Link
            href={makeHref(basePath, searchParams, { page: query.page - 1 })}
            className="rounded-md border border-line bg-surface px-3 py-1 hover:bg-zinc-50"
          >
            ← Previous
          </Link>
        ) : (
          <span className="rounded-md border border-line bg-surface px-3 py-1 opacity-40">
            ← Previous
          </span>
        )}
        <span>
          Page {query.page} / {totalPages}
        </span>
        {query.page < totalPages ? (
          <Link
            href={makeHref(basePath, searchParams, { page: query.page + 1 })}
            className="rounded-md border border-line bg-surface px-3 py-1 hover:bg-zinc-50"
          >
            Next →
          </Link>
        ) : (
          <span className="rounded-md border border-line bg-surface px-3 py-1 opacity-40">
            Next →
          </span>
        )}
      </div>
    </div>
  );
}
