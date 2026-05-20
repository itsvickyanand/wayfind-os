import { prisma } from "@/lib/prisma";
import { requirePermission, can } from "@/lib/session";
import {
  TASK_COLUMNS,
  TASK_COL_LABEL,
  TASK_PRIORITIES,
  priorityColor,
} from "@/lib/ops";
import {
  PageHeader,
  Card,
  Input,
  Select,
  Field,
  Button,
  Badge,
} from "@/components/ui";
import { createTask, moveTask } from "./actions";

export default async function TasksPage() {
  await requirePermission("operations.view");
  const canEdit = await can("operations.edit");

  const [tasks, users] = await Promise.all([
    prisma.task.findMany({
      include: {
        assignedTo: { select: { name: true } },
        booking: { include: { lead: { select: { contactName: true } } } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({ select: { id: true, name: true } }),
  ]);

  const byCol = Object.fromEntries(
    TASK_COLUMNS.map((c) => [c, tasks.filter((t) => t.status === c)]),
  );

  return (
    <div>
      <PageHeader
        title="Task Board"
        subtitle="Operations Kanban — assignment, priority, SLA"
      />

      {canEdit && (
        <Card className="mb-6">
          <form
            action={createTask}
            className="grid grid-cols-1 gap-3 sm:grid-cols-5"
          >
            <div className="sm:col-span-2">
              <Field label="Title">
                <Input name="title" required />
              </Field>
            </div>
            <Field label="Priority">
              <Select name="priority" defaultValue="medium">
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Assignee">
              <Select name="assignedToId">
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end gap-2">
              <Field label="Due">
                <Input name="dueDate" type="date" />
              </Field>
              <Button type="submit" size="sm">
                Add
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {TASK_COLUMNS.map((col) => (
          <div key={col}>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-zinc-700">
                {TASK_COL_LABEL[col]}
              </span>
              <span className="text-xs text-zinc-400">
                {byCol[col].length}
              </span>
            </div>
            <div className="space-y-2">
              {byCol[col].map((t) => {
                const idx = TASK_COLUMNS.indexOf(col);
                const overdue =
                  t.dueDate &&
                  t.status !== "done" &&
                  new Date(t.dueDate) < new Date();
                return (
                  <div
                    key={t.id}
                    className="rounded-lg border border-zinc-200 bg-white p-3"
                  >
                    <div className="text-sm font-medium text-zinc-800">
                      {t.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <Badge color={priorityColor(t.priority)}>
                        {t.priority}
                      </Badge>
                      {t.booking?.lead && (
                        <span className="text-xs text-zinc-400">
                          {t.booking.lead.contactName}
                        </span>
                      )}
                      {overdue && <Badge color="red">overdue</Badge>}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      {t.assignedTo?.name ?? "Unassigned"}
                      {t.dueDate
                        ? ` · due ${new Date(t.dueDate).toLocaleDateString(
                            "en-IN",
                          )}`
                        : ""}
                    </div>
                    {canEdit && (
                      <div className="mt-2 flex gap-1">
                        {idx > 0 && (
                          <form
                            action={moveTask.bind(
                              null,
                              t.id,
                              TASK_COLUMNS[idx - 1],
                            )}
                          >
                            <button className="rounded border border-zinc-300 px-2 py-0.5 text-xs hover:bg-zinc-50">
                              ←
                            </button>
                          </form>
                        )}
                        {idx < TASK_COLUMNS.length - 1 && (
                          <form
                            action={moveTask.bind(
                              null,
                              t.id,
                              TASK_COLUMNS[idx + 1],
                            )}
                          >
                            <button className="rounded border border-zinc-300 px-2 py-0.5 text-xs hover:bg-zinc-50">
                              →
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {byCol[col].length === 0 && (
                <div className="rounded-lg border border-dashed border-zinc-200 p-4 text-center text-xs text-zinc-400">
                  Empty
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
