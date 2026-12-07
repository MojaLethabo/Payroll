import { redirect } from 'next/navigation';
import { me } from '../lib/auth';
export default function Home() { { const r = me().role; redirect(r === 'co' ? '/hours' : r === 'dir' ? '/dashboard' : '/payrun'); }; }
