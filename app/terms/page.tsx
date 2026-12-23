import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of use | SmartSchool",
  description: "The rules for using the SmartSchool school management system.",
};

export default function TermsPage() {
  return (
    <div className="landing-root min-h-screen bg-[#131209] px-4 py-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-[680px]">
        <Link
          href="/"
          className="body-4 rounded-lg text-[#E8C468] transition-colors duration-300 hover:text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]"
        >
          ← Back to home
        </Link>

        <h1 className="heading-2 mt-8">Terms of use</h1>
        <p className="body-3 mt-4 text-[#B8B2A4]">
          These terms apply when you use the SmartSchool school management system.
        </p>

        <h2 className="heading-5 mt-8">Authorized use</h2>
        <p className="body-3 mt-2 text-[#B8B2A4]">
          SmartSchool is for use by school staff, students and parents who receive an account from
          their school. Use your own account and keep your password private. Do not share student
          records outside the access your role allows.
        </p>

        <h2 className="heading-5 mt-8">School control</h2>
        <p className="body-3 mt-2 text-[#B8B2A4]">
          The school manages accounts, roles and records. The school may update access or disable an
          account when it is no longer needed.
        </p>

        <h2 className="heading-5 mt-8">Changes</h2>
        <p className="body-3 mt-2 text-[#B8B2A4]">
          The system is provided for school operations and may change as features are added. Check
          this page for updates to these terms.
        </p>

        <nav aria-label="Legal" className="mt-12 flex flex-wrap gap-6">
          <Link
            href="/privacy"
            className="body-5 rounded-lg text-[#A6A092] transition-colors duration-300 hover:text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]"
          >
            Privacy policy
          </Link>
          <Link
            href="/"
            className="body-5 rounded-lg text-[#A6A092] transition-colors duration-300 hover:text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]"
          >
            Home
          </Link>
        </nav>
      </div>
    </div>
  );
}
