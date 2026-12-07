import { redirect } from 'next/navigation';
import { me } from '../lib/auth';
export default async function Home() { { const r = (await me()).role; redirect(r === 'co' ? '/hours' : r === 'dir' ? '/dashboard' : '/payrun'); }; }
