'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export default function Nav({ items }: { items: readonly (readonly string[])[] }) {
  const p = usePathname();
  return <nav>{items.map(([h, l]) => <Link key={h} href={h} className={p === h ? 'on' : ''}>{l}</Link>)}</nav>;
}
