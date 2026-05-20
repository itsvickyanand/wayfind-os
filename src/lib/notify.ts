import { prisma } from "@/lib/prisma";

export async function notify(
  userIds: string[],
  type: string,
  body: string,
  link?: string,
) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (ids.length === 0) return;
  await prisma.notification.createMany({
    data: ids.map((userId) => ({ userId, type, body, link: link ?? null })),
  });
}

// Resolve all user ids holding any of the given role names.
export async function usersWithRole(roleNames: string[]): Promise<string[]> {
  const rows = await prisma.userRole.findMany({
    where: { role: { name: { in: roleNames } } },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}
