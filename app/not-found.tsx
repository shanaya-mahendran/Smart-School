import Link from "next/link";

export default function NotFound() {
  return (
    <div className="landing-root flex min-h-screen items-center justify-center bg-[#131209] px-4 text-[#F5F1E8]">
      <div className="w-full max-w-[680px]">
        <p className="caption-3 text-[#E8C468]">Page not found</p>
        <h1 className="heading-2 mt-3">This page is not on the timetable</h1>
        <p className="body-3 mt-4 text-[#B8B2A4]">
          The link may be old, or the page may have moved. Go back to the home page or open the sign
          in page to continue.
        </p>

        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            href="/"
            className="button-md inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5F1E8] px-3 py-2 text-[#131209] transition duration-300 hover:bg-[#E8E3D5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209] active:scale-[0.98]"
          >
            Back to home
          </Link>
          <Link
            href="/login"
            className="button-md inline-flex items-center justify-center gap-2 rounded-xl border border-[#313131] bg-[#1F1F1F] px-3 py-2 text-[#F5F1E8] transition duration-300 hover:bg-[#272727] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209] active:scale-[0.98]"
          >
            Go to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
