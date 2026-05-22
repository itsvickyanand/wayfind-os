import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Permission } from "@/lib/rbac";

export async function getSessionUser() {
  const session = await auth();
  return session?.user ?? null;
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  // NextAuth's JWT is trusted as-is once decoded; the `sub` claim is the
  // user.id from whichever DB was active when the user signed in. If you
  // ever swap DATABASE_URL (Postgres.app ↔ Neon ↔ Docker), the cached JWT
  // now carries a user.id that doesn't exist in the new DB — every
  // foreign-key write downstream will crash. Re-validate against the
  // current DB and bounce to /login if the user has vanished.
  const exists = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true },
  });
  if (!exists) redirect("/login?stale=1");
  return user;
}

export async function requirePermission(permission: Permission) {
  const user = await requireUser();
  if (!hasPermission(user.permissions, permission)) {
    redirect("/denied");
  }
  return user;
}

export async function can(permission: Permission) {
  const user = await getSessionUser();
  return hasPermission(user?.permissions, permission);
}
