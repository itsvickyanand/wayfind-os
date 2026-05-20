"use client";

import { useState } from "react";
import { LEAD_STAGES, STAGE_LABEL, LOST_REASONS } from "@/lib/crm";
import { Select, Button } from "@/components/ui";

export function StageForm({
  current,
  action,
}: {
  current: string;
  action: (formData: FormData) => Promise<void>;
}) {
  const [stage, setStage] = useState(current);
  const needsReason = stage === "lost" || stage === "cold";

  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <div>
        <Select
          name="stage"
          value={stage}
          onChange={(e) => setStage(e.target.value)}
        >
          {LEAD_STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABEL[s]}
            </option>
          ))}
        </Select>
      </div>
      {needsReason && (
        <Select name="lostReason" defaultValue={LOST_REASONS[0]}>
          {LOST_REASONS.map((r) => (
            <option key={r} value={r}>
              {r.replace(/_/g, " ")}
            </option>
          ))}
        </Select>
      )}
      <Button type="submit" size="sm">
        Update Stage
      </Button>
    </form>
  );
}
