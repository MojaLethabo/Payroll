'use client';
import { useFormStatus } from 'react-dom';
export default function Submit({ children, confirm, className = 'btn', ...p }: any) {
  const { pending } = useFormStatus();
  return (
    <button {...p} className={className} disabled={p.disabled || pending}
      onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {pending ? 'Please wait…' : children}
    </button>
  );
}
