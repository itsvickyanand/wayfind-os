import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { PageHeader, Card, Button, Badge, EmptyState } from "@/components/ui";
import { markAllRead, markRead } from "./actions";

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread`}
        action={
          unread > 0 ? (
            <form action={markAllRead}>
              <Button type="submit" size="sm" variant="secondary">
                Mark all read
              </Button>
            </form>
          ) : undefined
        }
      />
      {items.length === 0 ? (
        <EmptyState>You&apos;re all caught up.</EmptyState>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <Card
              key={n.id}
              className={n.read ? "opacity-60" : "border-brand/30"}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {!n.read && <Badge color="red">new</Badge>}
                    <span className="text-xs uppercase tracking-wide text-zinc-400">
                      {n.type}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-zinc-800">{n.body}</div>
                  <div className="mt-1 text-xs text-zinc-400">
                    {new Date(n.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {n.link && (
                    <Link
                      href={n.link}
                      className="text-xs text-brand hover:underline"
                    >
                      Open →
                    </Link>
                  )}
                  {!n.read && (
                    <form action={markRead.bind(null, n.id)}>
                      <button className="text-xs text-zinc-500 hover:underline">
                        Mark read
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
