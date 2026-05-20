"use client";

import { useState } from "react";
import type { MasterConfig } from "@/lib/masters";
import {
  Button,
  Input,
  Select,
  Textarea,
  Field,
  Table,
  Th,
  Td,
  Badge,
  EmptyState,
} from "@/components/ui";

type Row = Record<string, unknown>;

export function MasterManager({
  cfg,
  rows,
  destinations,
  canEdit,
  saveAction,
  deleteAction,
  importAction,
}: {
  cfg: MasterConfig;
  rows: Row[];
  destinations: { id: string; name: string }[];
  canEdit: boolean;
  saveAction: (formData: FormData) => Promise<void>;
  deleteAction: (id: string) => Promise<void>;
  importAction?: (formData: FormData) => Promise<void>;
}) {
  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);

  const listed = cfg.fields.filter((f) => f.listed);
  const destName = (id: unknown) =>
    destinations.find((d) => d.id === id)?.name ?? "—";

  function startNew() {
    setEditing(null);
    setOpen(true);
  }
  function startEdit(r: Row) {
    setEditing(r);
    setOpen(true);
  }

  return (
    <div>
      {canEdit && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Button onClick={startNew}>+ New {cfg.singular}</Button>
          {importAction && (
            <form
              action={importAction}
              className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs"
            >
              <span className="text-muted">Import CSV:</span>
              <input
                type="file"
                name="file"
                accept=".csv,text/csv"
                required
                className="text-xs"
              />
              <button className="rounded-md bg-foreground px-2 py-1 text-white">
                Upload
              </button>
            </form>
          )}
        </div>
      )}

      {open && canEdit && (
        <form
          action={async (fd) => {
            await saveAction(fd);
            setOpen(false);
            setEditing(null);
          }}
          className="mb-6 rounded-xl border border-zinc-200 bg-white p-5"
        >
          <div className="mb-4 text-sm font-semibold text-zinc-700">
            {editing ? `Edit ${cfg.singular}` : `New ${cfg.singular}`}
          </div>
          {editing && (
            <input type="hidden" name="__id" value={String(editing.id)} />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {cfg.fields.map((f) => {
              const val = editing?.[f.name];
              if (f.type === "textarea") {
                return (
                  <div key={f.name} className="sm:col-span-2">
                    <Field label={f.label}>
                      <Textarea
                        name={f.name}
                        rows={2}
                        defaultValue={(val as string) ?? ""}
                      />
                    </Field>
                  </div>
                );
              }
              if (f.type === "boolean") {
                return (
                  <label
                    key={f.name}
                    className="flex items-center gap-2 text-sm text-zinc-700"
                  >
                    <input
                      type="checkbox"
                      name={f.name}
                      defaultChecked={Boolean(val)}
                    />
                    {f.label}
                  </label>
                );
              }
              if (f.type === "select") {
                return (
                  <Field key={f.name} label={f.label}>
                    <Select
                      name={f.name}
                      defaultValue={(val as string) ?? f.options?.[0]}
                    >
                      {f.options?.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </Select>
                  </Field>
                );
              }
              if (f.type === "destination") {
                return (
                  <Field key={f.name} label={f.label}>
                    <Select
                      name={f.name}
                      defaultValue={(val as string) ?? ""}
                      required={f.required}
                    >
                      <option value="">Select…</option>
                      {destinations.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                );
              }
              if (f.type === "date") {
                let dv = "";
                if (val) {
                  try {
                    dv = new Date(val as string | Date)
                      .toISOString()
                      .slice(0, 10);
                  } catch {}
                }
                return (
                  <Field key={f.name} label={f.label}>
                    <Input
                      name={f.name}
                      type="date"
                      required={f.required}
                      defaultValue={dv}
                    />
                  </Field>
                );
              }
              return (
                <Field key={f.name} label={f.label}>
                  <Input
                    name={f.name}
                    type={f.type === "number" ? "number" : "text"}
                    step={f.step}
                    required={f.required}
                    defaultValue={
                      val === null || val === undefined
                        ? ""
                        : String(val)
                    }
                  />
                </Field>
              );
            })}
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="submit">Save</Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setOpen(false);
                setEditing(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <EmptyState>No {cfg.label.toLowerCase()} yet.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              {listed.map((f) => (
                <Th key={f.name}>{f.label}</Th>
              ))}
              {canEdit && <Th>Actions</Th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r.id)}>
                {listed.map((f) => (
                  <Td key={f.name}>
                    {f.type === "destination" ? (
                      destName(r[f.name])
                    ) : f.name === "status" ? (
                      <Badge
                        color={r.status === "active" ? "green" : "gray"}
                      >
                        {String(r.status)}
                      </Badge>
                    ) : f.type === "boolean" ? (
                      r[f.name] ? "Yes" : "No"
                    ) : f.type === "date" ? (
                      r[f.name]
                        ? new Date(
                            r[f.name] as string | Date,
                          ).toLocaleDateString("en-IN")
                        : "—"
                    ) : (
                      String(r[f.name] ?? "—")
                    )}
                  </Td>
                ))}
                {canEdit && (
                  <Td>
                    <div className="flex gap-3">
                      <button
                        onClick={() => startEdit(r)}
                        className="text-xs font-medium text-brand hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          if (confirm("Soft-delete this record?"))
                            deleteAction(String(r.id));
                        }}
                        className="text-xs font-medium text-zinc-500 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
