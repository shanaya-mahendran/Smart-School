import type { Metadata } from "next";
import LandingNav from "@/components/landing/LandingNav";
import Reveal from "@/components/landing/Reveal";
import TaglineReveal from "@/components/landing/TaglineReveal";
import TimetableMockup from "@/components/landing/TimetableMockup";

const title = "SmartSchool | Run your school day from one calm place";
const description =
  "SmartSchool connects attendance, module assessment, timetables, fees and parent notices for your whole school.";
const socialImage = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "SmartSchool: run your school day from one calm place",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title,
  description,
  openGraph: {
    title,
    description,
    type: "website",
    siteName: "SmartSchool",
    images: [socialImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [socialImage],
  },
};

const faqs = [
  {
    question: "What is SmartSchool?",
    answer:
      "SmartSchool is a school management system for admin teams, teachers, students and parents. It brings attendance, module assessment, timetables, fees and notices into one place.",
  },
  {
    question: "Who can use the system?",
    answer:
      "Each person signs in with their school account and sees the portal for their role. Admin staff manage school records, teachers manage their classes, students see their own progress and parents see only their linked children.",
  },
  {
    question: "How does the timetable generator work?",
    answer:
      "You set up classes, teachers, subjects, rooms, subject requirements and teacher workload limits. The generator places every required lesson while checking teacher and room clashes, availability, double periods and workload. You review the draft, approve it and publish it. Published versions are locked.",
  },
  {
    question: "How are module grades calculated?",
    answer:
      "Module grades combine formative evidence and summative scores with a default 70/30 split. Formative work uses four rubric levels. Work marked as pending is not counted as zero, and work marked as excused is skipped. Results go through moderation and release before parents see them.",
  },
  {
    question: "Can teachers score without an internet connection?",
    answer:
      "The assessment scoring screen keeps entries in a local queue and syncs them when the connection returns. Offline attendance is not available yet.",
  },
  {
    question: "How do parents see their child's records?",
    answer:
      "Parent accounts are linked to specific children. A parent sees attendance, invoices, notices, progress and report cards for linked children only.",
  },
  {
    question: "How do I get an account?",
    answer:
      "Click Get started to open the sign in page. Use your existing school account to sign in. If you do not have one, contact your school office.",
  },
  {
    question: "Does the system support Sinhala and Tamil?",
    answer:
      "Rubric level labels include Sinhala and Tamil, and timetable PDFs use Sinhala and Tamil fonts. The rest of the interface is in English.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: faq.answer,
    },
  })),
};

const benefits = [
  {
    number: "01",
    title: "One record for every role",
    body: "Admin, teachers, students and parents work from the same school data. Each portal shows only what the role allows.",
  },
  {
    number: "02",
    title: "Assessment that explains the grade",
    body: "Four rubric levels, summative scores and a 70/30 module grade show what a student knows. Pending work is flagged, not counted as zero.",
  },
  {
    number: "03",
    title: "Timetables you can trust",
    body: "Teacher workload, availability and room needs are checked before publish. A published version stays locked, and edits become a new draft.",
  },
  {
    number: "04",
    title: "A clear view for parents",
    body: "Parents see attendance, invoices, notices and progress for their linked children, with report cards and timetable downloads.",
  },
];

const steps = [
  {
    number: "01",
    title: "Set up your school",
    body: "Add classes, staff, subjects, rooms and the term week. Assign teachers and set their workload limits.",
  },
  {
    number: "02",
    title: "Run the daily work",
    body: "Teachers mark attendance, score activities and add comments. Admin staff manage fees, invoices and notices.",
  },
  {
    number: "03",
    title: "Review and publish",
    body: "Moderate results, generate and validate the timetable, approve it and publish. Teachers and parents see the published view.",
  },
];

const roles = [
  {
    role: "Admin",
    body: "School records, fees, notices, timetable setup, moderation and publishing.",
  },
  {
    role: "Teacher",
    body: "Assigned classes, attendance, module scoring, results and own published timetable.",
  },
  {
    role: "Student",
    body: "Own attendance, grades, invoices, notices and module progress.",
  },
  {
    role: "Parent",
    body: "Linked child attendance, invoices, notices, progress and report cards.",
  },
];

const buttonClass =
  "button-md inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5F1E8] px-3 py-2 text-[#131209] transition duration-300 hover:bg-[#E8E3D5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209] active:scale-[0.98]";

const linkClass =
  "body-5 rounded-lg text-[#A6A092] transition-colors duration-300 hover:text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]";

export default function LandingPage() {
  return (
    <div id="top" className="landing-root min-h-screen bg-[#131209] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <a
        href="#main"
        className="button-sm sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-[#F5F1E8] focus:px-3 focus:py-2 focus:text-[#131209]"
      >
        Skip to content
      </a>

      <LandingNav />

      <main id="main">
        <section className="pb-16 pt-24 sm:pb-24">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
            <div>
              <p className="caption-3 inline-flex items-center gap-2 rounded-lg border border-[#272727] bg-[#181818] px-3 py-2 text-[#E8C468]">
                <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#E8C468]" />
                School management, joined up
              </p>

              <h1 className="heading-1 mt-6 max-w-[680px]">
                <span className="bg-gradient-to-r from-[#FFFFFF] to-[#9B9B9B] bg-clip-text text-transparent">
                  Run your school day
                  <br className="hidden sm:block" /> from one calm place
                </span>
              </h1>

              <p className="body-3 mt-4 max-w-[680px] text-[#B8B2A4]">
                SmartSchool connects attendance, module assessment, timetables, fees and parent
                notices for your whole school.
              </p>

              <div className="mt-8">
                <a href="/login" className={buttonClass}>
                  Get started
                  <span aria-hidden="true">→</span>
                </a>
                <p className="caption-2 mt-3 text-[#8F897C]">
                  Use your school account on the sign in page.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
                {["4 role portals", "Versioned timetable publishing", "Offline scoring queue"].map(
                  (item) => (
                    <span
                      key={item}
                      className="caption-1 flex items-center gap-2 text-[#C9C3B6]"
                    >
                      <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[#E8C468]" />
                      {item}
                    </span>
                  )
                )}
              </div>
            </div>

            <TimetableMockup />
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <p className="caption-3 text-[#E8C468]">The problem</p>
              <h2 className="heading-2 mt-3 max-w-[680px]">
                The school day should not live in six different places
              </h2>
              <p className="body-3 mt-4 max-w-[680px] text-[#B8B2A4]">
                Registers on paper. Marks in spreadsheets. Timetable changes in chat. SmartSchool
                puts the record in one place and shows each person only what their role needs.
              </p>
            </Reveal>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <Reveal className="rounded-2xl border border-[#272727] bg-[#181818] p-6">
                <h3 className="title-2 text-[#C9C3B6]">Without one shared system</h3>
                <ul className="mt-4 space-y-3">
                  {[
                    "Attendance in paper registers",
                    "Marks spread across separate sheets",
                    "Timetable changes sent in messages",
                    "Fee questions handled one by one",
                  ].map((item) => (
                    <li key={item} className="body-6 flex gap-3 text-[#A6A092]">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#8F897C]"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </Reveal>

              <Reveal
                delay={0.1}
                className="rounded-2xl border border-[#313131] bg-[#1F1F1F] p-6"
              >
                <h3 className="title-2 text-[#F5F1E8]">With SmartSchool</h3>
                <ul className="mt-4 space-y-3">
                  {[
                    "One student record shared by every role",
                    "Assessment by learning outcome, with support flags",
                    "Versioned timetables with locked published snapshots",
                    "A linked parent view for attendance, fees and notices",
                  ].map((item) => (
                    <li key={item} className="body-6 flex gap-3 text-[#DAD5C9]">
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#E8C468]"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </Reveal>
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <p className="caption-3 text-[#E8C468]">What you get</p>
              <h2 className="heading-2 mt-3 max-w-[680px]">
                Everything your team needs, without the paper chase
              </h2>
            </Reveal>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {benefits.map((benefit, index) => (
                <Reveal
                  key={benefit.number}
                  delay={index * 0.05}
                  className="rounded-2xl border border-[#272727] bg-[#181818] p-6"
                >
                  <p className="caption-3 text-[#E8C468]">{benefit.number}</p>
                  <h3 className="title-2 mt-3 text-[#F5F1E8]">{benefit.title}</h3>
                  <p className="body-6 mt-2 text-[#B8B2A4]">{benefit.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#181818] py-20 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <p className="caption-3 text-[#E8C468]">The promise</p>
            <div className="mt-4">
              <TaglineReveal text="Less paper. Fewer missed lessons. More time for teaching." />
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <p className="caption-3 text-[#E8C468]">How it works</p>
              <h2 className="heading-2 mt-3 max-w-[680px]">
                From setup to published timetable in three steps
              </h2>
            </Reveal>

            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {steps.map((step, index) => (
                <Reveal
                  key={step.number}
                  delay={index * 0.07}
                  className="rounded-2xl border border-[#272727] bg-[#181818] p-6"
                >
                  <p className="heading-4 text-[#313131]">{step.number}</p>
                  <h3 className="title-2 mt-3 text-[#F5F1E8]">{step.title}</h3>
                  <p className="body-6 mt-2 text-[#B8B2A4]">{step.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <p className="caption-3 text-[#E8C468]">Inside the system</p>
              <h2 className="heading-2 mt-3 max-w-[680px]">
                Built for the people in the school
              </h2>
              <p className="body-3 mt-4 max-w-[680px] text-[#B8B2A4]">
                Every role gets its own view of the same record. The work stays connected, and
                access stays clear.
              </p>
            </Reveal>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {roles.map((item, index) => (
                <Reveal
                  key={item.role}
                  delay={index * 0.05}
                  className="rounded-2xl border border-[#272727] bg-[#181818] p-6"
                >
                  <h3 className="title-2 text-[#F5F1E8]">{item.role}</h3>
                  <p className="body-6 mt-2 text-[#B8B2A4]">{item.body}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="questions" className="scroll-mt-24 py-16 sm:py-24">
          <div className="mx-auto grid w-full max-w-6xl gap-12 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
            <Reveal>
              <p className="caption-3 text-[#E8C468]">Questions</p>
              <h2 className="heading-2 mt-3 max-w-[680px]">Questions, answered</h2>
              <p className="body-3 mt-4 max-w-[680px] text-[#B8B2A4]">
                The short answers to the things school teams ask before they open the system.
              </p>
            </Reveal>

            <div className="space-y-3">
              {faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-[#272727] bg-[#181818] open:border-[#313131]"
                >
                  <summary className="title-2 flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl p-4 text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-inset">
                    {faq.question}
                    <span
                      aria-hidden="true"
                      className="caption-1 shrink-0 text-[#E8C468] transition-transform duration-500 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="body-6 px-4 pb-4 text-[#B8B2A4]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pb-20 pt-4 sm:pb-24">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal className="rounded-3xl border border-[#272727] bg-[#181818] p-8 sm:p-12">
              <p className="caption-3 text-[#E8C468]">Get started</p>
              <h2 className="heading-2 mt-3 max-w-[680px]">
                Run your school day from one calm place
              </h2>
              <p className="body-3 mt-4 max-w-[680px] text-[#B8B2A4]">
                Open the system with your school account and see the portal for your role.
              </p>
              <div className="mt-8">
                <a href="/login" className={buttonClass}>
                  Get started
                  <span aria-hidden="true">→</span>
                </a>
                <p className="caption-2 mt-3 text-[#8F897C]">
                  Use your school account on the sign in page.
                </p>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <footer className="pb-12">
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="h-px w-full bg-[#272727]" />
          <div className="flex flex-col gap-6 pt-8 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="title-2 text-[#F5F1E8]">SmartSchool</p>
              <p className="caption-2 mt-1 max-w-[680px] text-[#8F897C]">
                School management for admin teams, teachers, students and parents.
              </p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
              <a href="/privacy" className={linkClass}>
                Privacy policy
              </a>
              <a href="/terms" className={linkClass}>
                Terms of use
              </a>
              <a href="#top" className={linkClass}>
                Back to top
              </a>
            </nav>
          </div>
          <p className="caption-5 mt-8 text-[#8F897C]">© 2026 SmartSchool</p>
        </div>
      </footer>
    </div>
  );
}
