import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0d1a10] text-slate-100">
      <h2 className="text-2xl font-black text-yellow-400 mb-2 font-vintage">পৃষ্ঠাটি পাওয়া যায়নি (404)</h2>
      <p className="text-sm text-emerald-200 mb-4">বাংলা মনোপলি মূল পাতায় ফিরে যান</p>
      <Link
        href="/"
        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl text-xs transition"
      >
        খেলার বোর্ডে ফিরুন 🎲
      </Link>
    </div>
  );
}
