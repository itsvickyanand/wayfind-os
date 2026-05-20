"use client";

import { useState } from "react";
import {
  User,
  Plus,
  Edit2,
  Trash2,
  Star,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { Input, Select, Field, Button, Card, Badge } from "@/components/ui";

export type VisaRow = {
  id: string;
  country: string;
  visaType: string;
  status: string;
  submittedAt: string | null;
  approvedAt: string | null;
  stampedAt: string | null;
  referenceNumber: string | null;
  notes: string | null;
};

export type TravellerRow = {
  id: string;
  isPrimary: boolean;
  firstName: string;
  lastName: string;
  type: string;
  gender: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  passportNumber: string | null;
  passportExpiry: string | null;
  passportImageUrl: string | null;
  dietary: string | null;
  allergies: string | null;
  specialRequirements: string | null;
  specialOccasion: string | null;
  visaApplications: VisaRow[];
};

export function TravellersCard({
  travellers,
  departureDate,
  saveAction,
  deleteAction,
  saveVisaAction,
  deleteVisaAction,
}: {
  travellers: TravellerRow[];
  departureDate: string | null;
  saveAction: (formData: FormData) => Promise<void>;
  deleteAction: (id: string) => Promise<void>;
  saveVisaAction?: (
    travellerId: string,
    formData: FormData,
  ) => Promise<void>;
  deleteVisaAction?: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<TravellerRow | null>(null);
  const [open, setOpen] = useState(false);

  function start(t: TravellerRow | null) {
    setEditing(t);
    setOpen(true);
  }
  function cancel() {
    setEditing(null);
    setOpen(false);
  }

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
          <User className="h-3.5 w-3.5" />
          Travellers ({travellers.length})
        </div>
        <Button onClick={() => start(null)} size="sm" variant="secondary">
          <Plus className="h-3 w-3" /> Add
        </Button>
      </div>

      {travellers.length === 0 ? (
        <p className="text-xs text-muted">
          No travellers captured yet. Collect passport details early to avoid
          last-minute scrambles.
        </p>
      ) : (
        <ul className="space-y-2">
          {travellers.map((t) => (
            <TravellerRowItem
              key={t.id}
              t={t}
              departureDate={departureDate}
              onEdit={() => start(t)}
              onDelete={() => {
                if (confirm(`Remove ${t.firstName} ${t.lastName}?`))
                  deleteAction(t.id);
              }}
              saveVisaAction={saveVisaAction}
              deleteVisaAction={deleteVisaAction}
            />
          ))}
        </ul>
      )}

      {open && (
        <form
          action={async (fd) => {
            await saveAction(fd);
            cancel();
          }}
          className="mt-4 rounded-xl border border-line bg-background/40 p-4"
        >
          <div className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
            {editing ? `Edit ${editing.firstName}` : "Add a traveller"}
          </div>
          {editing && <input type="hidden" name="__id" value={editing.id} />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="First name (as on passport) *">
              <Input
                name="firstName"
                required
                defaultValue={editing?.firstName ?? ""}
              />
            </Field>
            <Field label="Last name (as on passport) *">
              <Input
                name="lastName"
                required
                defaultValue={editing?.lastName ?? ""}
              />
            </Field>
            <Field label="Type">
              <Select name="type" defaultValue={editing?.type ?? "adult"}>
                <option value="adult">Adult</option>
                <option value="child">Child</option>
                <option value="infant">Infant</option>
              </Select>
            </Field>
            <Field label="Gender">
              <Select name="gender" defaultValue={editing?.gender ?? ""}>
                <option value="">—</option>
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="other">Other / prefer not to say</option>
              </Select>
            </Field>
            <Field label="Date of birth">
              <Input
                name="dateOfBirth"
                type="date"
                defaultValue={editing?.dateOfBirth?.slice(0, 10) ?? ""}
              />
            </Field>
            <Field label="Nationality">
              <Input
                name="nationality"
                defaultValue={editing?.nationality ?? ""}
                placeholder="Indian"
              />
            </Field>
            <Field label="Passport number">
              <Input
                name="passportNumber"
                defaultValue={editing?.passportNumber ?? ""}
                placeholder="N1234567"
              />
            </Field>
            <Field label="Passport expiry">
              <Input
                name="passportExpiry"
                type="date"
                defaultValue={editing?.passportExpiry?.slice(0, 10) ?? ""}
              />
            </Field>
            <Field label="Passport scan">
              <input
                type="file"
                name="passportImage"
                accept="image/*,application/pdf"
                className="text-xs"
              />
            </Field>
            <Field label="Dietary preference">
              <Select name="dietary" defaultValue={editing?.dietary ?? ""}>
                <option value="">—</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="vegan">Vegan</option>
                <option value="jain">Jain</option>
                <option value="halal">Halal</option>
                <option value="kosher">Kosher</option>
                <option value="gluten-free">Gluten-free</option>
                <option value="non-vegetarian">Non-vegetarian</option>
              </Select>
            </Field>
            <Field label="Allergies">
              <Input
                name="allergies"
                defaultValue={editing?.allergies ?? ""}
                placeholder="Nuts, shellfish…"
              />
            </Field>
            <Field label="Special occasion during trip">
              <Select
                name="specialOccasion"
                defaultValue={editing?.specialOccasion ?? ""}
              >
                <option value="">—</option>
                <option value="birthday">Birthday</option>
                <option value="anniversary">Anniversary</option>
                <option value="honeymoon">Honeymoon</option>
                <option value="proposal">Proposal</option>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Mobility / accessibility / special requirements">
                <Input
                  name="specialRequirements"
                  defaultValue={editing?.specialRequirements ?? ""}
                  placeholder="Wheelchair, sea-view room essential, late check-in…"
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground sm:col-span-2">
              <input
                type="checkbox"
                name="isPrimary"
                defaultChecked={editing?.isPrimary ?? false}
              />
              Primary contact for this booking
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <Button type="submit" size="sm">
              Save traveller
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={cancel}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function TravellerRowItem({
  t,
  departureDate,
  onEdit,
  onDelete,
  saveVisaAction,
  deleteVisaAction,
}: {
  t: TravellerRow;
  departureDate: string | null;
  onEdit: () => void;
  onDelete: () => void;
  saveVisaAction?: (
    travellerId: string,
    formData: FormData,
  ) => Promise<void>;
  deleteVisaAction?: (id: string) => Promise<void>;
}) {
  const dep = departureDate ? new Date(departureDate) : null;
  const exp = t.passportExpiry ? new Date(t.passportExpiry) : null;
  let passportBadge: React.ReactNode = null;
  if (!t.passportNumber) {
    passportBadge = (
      <Badge color="amber">
        <AlertTriangle className="mr-1 inline h-3 w-3" /> No passport
      </Badge>
    );
  } else if (exp) {
    const monthsToExpiry = dep
      ? (exp.getTime() - dep.getTime()) / (1000 * 60 * 60 * 24 * 30)
      : (exp.getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30);
    if (monthsToExpiry < 0) {
      passportBadge = <Badge color="red">Expired</Badge>;
    } else if (monthsToExpiry < 6) {
      passportBadge = (
        <Badge color="amber">
          <AlertTriangle className="mr-1 inline h-3 w-3" /> Expires &lt; 6 mo of
          travel
        </Badge>
      );
    } else {
      passportBadge = (
        <Badge color="green">
          <CheckCircle2 className="mr-1 inline h-3 w-3" /> Passport ok
        </Badge>
      );
    }
  } else {
    passportBadge = <Badge color="amber">No expiry on file</Badge>;
  }

  const [visaOpen, setVisaOpen] = useState(false);
  const [editingVisa, setEditingVisa] = useState<VisaRow | null>(null);

  return (
    <li className="rounded-xl border border-line bg-background/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            {t.firstName} {t.lastName}
            {t.isPrimary && (
              <span title="Primary contact">
                <Star className="h-3.5 w-3.5 fill-current text-amber-500" />
              </span>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
            <span className="capitalize">{t.type}</span>
            {t.nationality && (
              <>
                <span>·</span>
                <span>{t.nationality}</span>
              </>
            )}
            {t.dietary && (
              <>
                <span>·</span>
                <span className="capitalize">{t.dietary}</span>
              </>
            )}
            {t.specialOccasion && (
              <>
                <span>·</span>
                <Badge color="blue">{t.specialOccasion}</Badge>
              </>
            )}
            {passportBadge}
          </div>
          {(t.allergies || t.specialRequirements) && (
            <div className="mt-1 text-[11px] text-muted">
              {t.allergies && <span>Allergies: {t.allergies}. </span>}
              {t.specialRequirements && <span>{t.specialRequirements}</span>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          {t.passportImageUrl && (
            <a
              href={t.passportImageUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-line bg-surface px-2 py-1 text-[10px] text-muted hover:text-brand"
            >
              Scan
            </a>
          )}
          <button
            onClick={onEdit}
            className="rounded-md p-1.5 text-muted hover:text-brand"
            title="Edit"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onDelete}
            className="rounded-md p-1.5 text-muted hover:text-red-600"
            title="Remove"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Visa applications */}
      {saveVisaAction && (
        <div className="mt-3 border-t border-line pt-2">
          {t.visaApplications.length === 0 && !visaOpen ? (
            <button
              onClick={() => {
                setEditingVisa(null);
                setVisaOpen(true);
              }}
              className="text-[11px] text-brand hover:underline"
            >
              + Add visa application
            </button>
          ) : (
            <>
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                Visas
                <button
                  onClick={() => {
                    setEditingVisa(null);
                    setVisaOpen(true);
                  }}
                  className="text-brand hover:underline"
                >
                  + Add
                </button>
              </div>
              <ul className="space-y-1">
                {t.visaApplications.map((v) => (
                  <li
                    key={v.id}
                    className="flex items-center justify-between rounded-md border border-line bg-surface px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">
                        {v.country}
                      </span>
                      <span className="ml-1 text-muted">— {v.visaType}</span>
                      {v.referenceNumber && (
                        <span className="ml-1 font-mono text-[10px] text-muted">
                          #{v.referenceNumber}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <Badge color={visaTone(v.status)}>
                        {v.status.replace(/_/g, " ")}
                      </Badge>
                      <button
                        onClick={() => {
                          setEditingVisa(v);
                          setVisaOpen(true);
                        }}
                        className="rounded-md p-1 text-muted hover:text-brand"
                        title="Edit"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      {deleteVisaAction && (
                        <button
                          onClick={() => {
                            if (confirm(`Remove ${v.country} visa?`))
                              deleteVisaAction(v.id);
                          }}
                          className="rounded-md p-1 text-muted hover:text-red-600"
                          title="Remove"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {visaOpen && (
            <form
              action={async (fd) => {
                await saveVisaAction(t.id, fd);
                setVisaOpen(false);
                setEditingVisa(null);
              }}
              className="mt-2 rounded-md border border-line bg-surface p-3"
            >
              {editingVisa && (
                <input type="hidden" name="__id" value={editingVisa.id} />
              )}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label="Country *">
                  <Input
                    name="country"
                    required
                    defaultValue={editingVisa?.country ?? ""}
                    placeholder="Indonesia / Schengen / UAE"
                  />
                </Field>
                <Field label="Visa type">
                  <Input
                    name="visaType"
                    defaultValue={editingVisa?.visaType ?? "Tourist"}
                  />
                </Field>
                <Field label="Status">
                  <Select
                    name="status"
                    defaultValue={editingVisa?.status ?? "not_started"}
                  >
                    <option value="not_started">Not started</option>
                    <option value="docs_collected">Docs collected</option>
                    <option value="submitted">Submitted</option>
                    <option value="interview">Interview scheduled</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="stamped">Stamped</option>
                  </Select>
                </Field>
                <Field label="Reference / file no.">
                  <Input
                    name="referenceNumber"
                    defaultValue={editingVisa?.referenceNumber ?? ""}
                  />
                </Field>
                <Field label="Submitted">
                  <Input
                    name="submittedAt"
                    type="date"
                    defaultValue={
                      editingVisa?.submittedAt?.slice(0, 10) ?? ""
                    }
                  />
                </Field>
                <Field label="Approved">
                  <Input
                    name="approvedAt"
                    type="date"
                    defaultValue={editingVisa?.approvedAt?.slice(0, 10) ?? ""}
                  />
                </Field>
                <Field label="Stamped">
                  <Input
                    name="stampedAt"
                    type="date"
                    defaultValue={editingVisa?.stampedAt?.slice(0, 10) ?? ""}
                  />
                </Field>
                <div />
                <div className="sm:col-span-2">
                  <Field label="Notes">
                    <Input
                      name="notes"
                      defaultValue={editingVisa?.notes ?? ""}
                    />
                  </Field>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button type="submit" size="sm">
                  Save visa
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setVisaOpen(false);
                    setEditingVisa(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </li>
  );
}

function visaTone(
  status: string,
): "amber" | "green" | "red" | "blue" | "gray" {
  if (status === "approved" || status === "stamped") return "green";
  if (status === "rejected") return "red";
  if (status === "submitted" || status === "interview") return "blue";
  if (status === "docs_collected") return "amber";
  return "gray";
}
