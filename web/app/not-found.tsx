import Link from 'next/link';
import { CircleIcon } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex items-center justify-center min-h-[100dvh]">
      <div className="max-w-md space-y-8 p-4 text-center">
        <div className="flex justify-center">
          <CircleIcon className="size-12 text-blue-600" />
        </div>
        <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
          Page Not Found
        </h1>
        <p className="text-base text-gray-500">
          The page you are looking for might have been removed, had its name
          changed, or is temporarily unavailable.
        </p>
        <Link
          href="/"
          className="mx-auto flex h-10 max-w-48 items-center justify-center rounded-[10px] border border-input bg-white px-4 text-sm font-semibold text-[#3b465b] transition-colors hover:bg-slate-50 focus:outline-none focus:ring-3 focus:ring-blue-500/20"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
