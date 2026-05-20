import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { Sidebar } from "@/components/sidebar";
import { AppChrome } from "@/components/app-chrome";
import { Toaster } from "@/components/toaster";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const unread = await prisma.notification.count({
    where: { userId: user.id, read: false },
  });

  return (
    <div className="flex h-screen bg-background">
      <Sidebar
        permissions={user.permissions}
        name={user.name ?? "User"}
        roles={user.roles}
        unread={unread}
      />
      <main className="flex-1 overflow-y-auto">
        <AppChrome />
        <div className="animate-in mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-10 lg:py-9">
          {children}
        </div>
      </main>
      <Toaster />
    </div>
  );
}
