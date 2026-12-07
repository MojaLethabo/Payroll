import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { load, Role, User } from './db';
export function cur(): User | null {
  const id = cookies().get('uid')?.value;
  return load().users.find((u) => u.id === id && u.on) || null;
}
export function me(roles?: Role[]): User {
  const u = cur();
  if (!u) redirect('/login');
  if (roles && !roles.includes(u.role)) redirect('/');
  return u;
}
export const ROLE: Record<Role, string> = { co: 'Portfolio coordinator', adm: 'Payroll administrator', dir: 'Director' };
