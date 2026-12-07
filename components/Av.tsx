export default function Av({ n }: { n: string }) {
  const p = n.split(' '), i = (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  return <><span className="av" aria-hidden="true">{i}</span>{n}</>;
}
