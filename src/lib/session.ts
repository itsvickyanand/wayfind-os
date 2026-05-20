import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { hasPermission, type Permission } from "@/lib/rbac";

export async function getSessionUser() {
  const session = await auth();
  return session?.user ?? null;
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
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
