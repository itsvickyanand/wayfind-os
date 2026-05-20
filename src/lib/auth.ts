import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ALL } from "@/lib/rbac";

async function loadUserAuth(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { roles: { include: { role: true } } },
  });
  if (!user || user.status !== "active") return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return null;

  const roleNames = user.roles.map((r) => r.role.name);
  const permSet = new Set<string>();
  for (const r of user.roles) {
    try {
      for (const p of JSON.parse(r.role.permissions) as string[]) permSet.add(p);
    } catch {
      /* ignore malformed permission JSON */
    }
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLogin: new Date() },
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    roles: roleNames,
    permissions: permSet.has(ALL) ? [ALL] : Array.from(permSet),
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (creds) => {
        const email = creds?.email as string | undefined;
        const password = creds?.password as string | undefined;
        if (!email || !password) return null;
        return await loadUserAuth(email, password);
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.roles = (user as { roles: string[] }).roles;
        token.permissions = (user as { permissions: string[] }).permissions;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub as string;
        session.user.roles = (token.roles as string[]) ?? [];
        session.user.permissions = (token.permissions as string[]) ?? [];
      }
      return session;
    },
  },
});
