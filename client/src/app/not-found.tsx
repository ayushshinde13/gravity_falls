import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#FBF6EC] p-6 text-center text-[#1A1A17]">
      <h1 className="font-serif text-[36px] font-bold">Page Not Found</h1>
      <p className="max-w-md text-[18px]">
        The page you are looking for is not available. Let us take you back to Sahayak.
      </p>
      <Link
        href="/"
        className="inline-flex min-h-[48px] items-center rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] px-6 py-3 text-[18px] font-bold text-[#1A1A17]"
      >
        Back to Home
      </Link>
    </div>
  );
}
