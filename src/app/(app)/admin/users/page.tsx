import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/session";
import { PageHeader, Table, Th, Td, Badge } from "@/components/ui";

export default async function UsersPage() {
  await requirePermission("admin.users");
  const users = await prisma.user.findMany({
    include: { roles: { include: { role: true } } },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Team members and their assigned roles"
      />
      <Table>
        <thead>
          <tr>
            <Th>Name</Th>
            <Th>Email</Th>
            <Th>Roles</Th>
            <Th>Status</Th>
            <Th>Last Login</Th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <Td>{u.name}</Td>
              <Td>{u.email}</Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  {u.roles.map((r) => (
                    <Badge key={r.roleId} color="blue">
                      {r.role.name}
                    </Badge>
                  ))}
                </div>
              </Td>
              <Td>
                <Badge color={u.status === "active" ? "green" : "red"}>
                  {u.status}
                </Badge>
              </Td>
              <Td>
                {u.lastLogin
                  ? new Date(u.lastLogin).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : "Never"}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
}
