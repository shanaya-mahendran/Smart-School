"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const links = [
  { id: "features", label: "Features" },
  { id: "how-it-works", label: "How it works" },
  { id: "questions", label: "Questions" },
];

const ease = [0.22, 1, 0.36, 1] as const;

export default function LandingNav() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("top");
  const reduce = useReducedMotion();

  useEffect(() => {
    const sectionIds = ["top", ...links.map((link) => link.id)];
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean) as HTMLElement[];

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
      <div className="relative z-50 flex items-center gap-6 rounded-2xl border border-[#272727] bg-[#181818]/70 px-4 py-2 backdrop-blur-xl">
        <a
          href="#top"
          aria-current={active === "top" ? "page" : undefined}
          className="flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]"
        >
          <span
            aria-hidden="true"
            className="title-3 flex h-8 w-8 items-center justify-center rounded-lg bg-[#F5F1E8] text-[#131209]"
          >
            S
          </span>
          <span className="title-2 text-[#F5F1E8]">SmartSchool</span>
        </a>

        <nav aria-label="Main" className="hidden items-center gap-6 md:flex">
          {links.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              aria-current={active === link.id ? "location" : undefined}
              className={`body-5 rounded-lg transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#181818] ${
                active === link.id ? "text-[#F5F1E8]" : "text-[#A6A092] hover:text-[#F5F1E8]"
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <a
          href="/login"
          className="button-sm hidden items-center gap-2 rounded-xl bg-[#F5F1E8] px-3 py-2 text-[#131209] transition duration-300 hover:bg-[#E8E3D5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#181818] active:scale-[0.98] md:inline-flex"
        >
          Get started
        </a>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((value) => !value)}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#313131] bg-[#1F1F1F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#181818] active:scale-[0.98] md:hidden"
        >
          <span
            className={`absolute h-0.5 w-5 bg-[#F5F1E8] transition-transform duration-500 ${
              open ? "translate-y-0 rotate-45" : "-translate-y-1"
            }`}
          />
          <span
            className={`absolute h-0.5 w-5 bg-[#F5F1E8] transition-transform duration-500 ${
              open ? "translate-y-0 -rotate-45" : "translate-y-1"
            }`}
          />
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduce ? { duration: 0 } : { duration: 0.5, ease }}
            className="fixed inset-0 z-40 flex min-h-screen flex-col justify-between bg-[#131209]/95 px-4 pb-12 pt-24 backdrop-blur-xl md:hidden"
          >
            <nav aria-label="Mobile" className="flex flex-col gap-8">
              {links.map((link, index) => (
                <motion.a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={() => setOpen(false)}
                  initial={reduce ? false : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { duration: 0.2, delay: Math.min(index * 0.06, 0.18), ease }
                  }
                  className="heading-4 rounded-lg text-[#F5F1E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209]"
                >
                  {link.label}
                </motion.a>
              ))}
            </nav>

            <motion.a
              href="/login"
              onClick={() => setOpen(false)}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                reduce ? { duration: 0 } : { duration: 0.2, delay: Math.min(3 * 0.06, 0.18), ease }
              }
              className="button-md inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5F1E8] px-3 py-2 text-[#131209] transition duration-300 hover:bg-[#E8E3D5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C468] focus-visible:ring-offset-2 focus-visible:ring-offset-[#131209] active:scale-[0.98]"
            >
              Get started
              <span aria-hidden="true">→</span>
            </motion.a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
