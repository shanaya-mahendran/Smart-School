import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy policy | SmartSchool",
  description: "How SmartSchool handles account details and school records.",
};

export default function PrivacyPage() {
  return (
    <div className="landing-root min-h-screen bg-[#131209] px-4 py-24 text-[#F5F1E8]">
      <div className="mx-auto w-full max-w-[680px]">
        <Link
          href="/"
          className="body-4 rounded-lg text-[#E8C468] transition-colors duration-300 hover:text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]"
        >
          ← Back to home
        </Link>

        <h1 className="heading-2 mt-8">Privacy policy</h1>
        <p className="body-3 mt-4 text-[#B8B2A4]">
          This page explains how SmartSchool handles account details and school records.
        </p>

        <h2 className="heading-5 mt-8">What the system stores</h2>
        <p className="body-3 mt-2 text-[#B8B2A4]">
          SmartSchool stores account details and school records entered by your school. This
          includes student names, attendance, assessment scores, invoices and notices. The school
          controls the records and decides who receives an account.
        </p>

        <h2 className="heading-5 mt-8">Who can see records</h2>
        <p className="body-3 mt-2 text-[#B8B2A4]">
          Access follows the role of the signed in user. Admin staff manage school records, teachers
          see their assigned classes, students see their own progress and parents see linked
          children only. The server checks these rules before it returns or changes data.
        </p>

        <h2 className="heading-5 mt-8">Passwords and sessions</h2>
        <p className="body-3 mt-2 text-[#B8B2A4]">
          Passwords are stored as bcrypt hashes. Sessions use a signed, HTTP only cookie. The
          system clears the cookie and local browser data when you sign out.
        </p>

        <h2 className="heading-5 mt-8">Requests</h2>
        <p className="body-3 mt-2 text-[#B8B2A4]">
          Contact your school office to request access, correction or removal of a record. The
          school office manages accounts and handles record requests.
        </p>

        <nav aria-label="Legal" className="mt-12 flex flex-wrap gap-6">
          <Link
            href="/terms"
            className="body-5 rounded-lg text-[#A6A092] transition-colors duration-300 hover:text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]"
          >
            Terms of use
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
