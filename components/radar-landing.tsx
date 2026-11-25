"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Clock, Github, Star } from "lucide-react";
import { GoalBox } from "@/components/goal-box";
import { closesAt, daysLeft } from "@/lib/goal";
import type { HackathonRow } from "@/lib/types";

const repoUrl = "https://github.com/Venky1209/HackRadar";
const profileUrl = "https://github.com/Venky1209";
const SOURCES = ["Devpost", "Devfolio", "Unstop", "MLH", "Luma"];

interface RadarLandingProps {
  onScan: () => void;
  onGoal: (goal: string) => void;
  hackathons: HackathonRow[];
}

function closesText(h: HackathonRow) {
  const hours = Math.max(0, Math.round((closesAt(h) - Date.now()) / 3_600_000));
  if (hours < 24) return `${hours}h left`;
  const days = daysLeft(h);
  return `${days} day${days === 1 ? "" : "s"} left`;
}

export function RadarLanding({ onScan, onGoal, hackathons }: RadarLandingProps) {
  const now = Date.now();
  const closingSoon = hackathons
    .filter((h) => closesAt(h) > now && closesAt(h) - now < 3 * 86_400_000)
    .sort((a, b) => (b.prize_usd ?? 0) - (a.prize_usd ?? 0) || closesAt(a) - closesAt(b))
    .slice(0, 6);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="h-[100svh] overflow-y-auto overflow-x-hidden"
    >
      <div className="mx-auto flex min-h-full max-w-5xl flex-col px-4 sm:px-6">
        <nav className="flex items-center justify-between py-5">
          <button type="button" onClick={onScan} className="flex items-center gap-2 text-white">
            <Image src="/icon.png" alt="" width={24} height={24} className="h-6 w-6" aria-hidden="true" />
            <span className="text-lg font-bold tracking-tight">HackRadar</span>
          </button>
          <a
            href={repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-300 transition hover:border-white/25 hover:text-white"
          >
            <Github className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Star on GitHub</span>
          </a>
        </nav>

        <section className="pt-10 text-center sm:pt-16">
          <p className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
            {hackathons.length} open right now, updated every morning
          </p>
          <h1 className="mx-auto mt-5 max-w-3xl text-balance text-4xl font-bold leading-[1.05] tracking-tight text-white sm:text-6xl">
            Find your next hackathon before it closes.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-balance text-base leading-7 text-zinc-400 sm:text-lg">
            One list from {SOURCES.join(", ").replace(/, (?=[^,]*$)/, " and ")}. Say what you are after and it shows the ones that fit.
          </p>

          <div className="mx-auto mt-8 max-w-xl text-left">
            <GoalBox large onSubmit={(goal) => (goal ? onGoal(goal) : onScan())} />
          </div>

          <button
            type="button"
            onClick={onScan}
            className="mt-6 inline-flex items-center gap-1.5 text-sm text-zinc-400 underline-offset-4 transition hover:text-white hover:underline"
          >
            or browse all {hackathons.length}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>

        {closingSoon.length ? (
          <section className="mt-16 sm:mt-20" aria-labelledby="closing-soon">
            <div className="mb-4 flex items-end justify-between gap-3">
              <h2 id="closing-soon" className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-amber-300">
                <Clock className="h-4 w-4" />
                Closing in the next 3 days
              </h2>
              <button type="button" onClick={() => onGoal("closing soon")} className="shrink-0 text-xs text-zinc-400 hover:text-white">
                See all
              </button>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {closingSoon.map((h) => (
                <li key={h.id}>
                  <a
                    href={h.registration_link}
                    target="_blank"
                    rel="noreferrer"
                    className="group flex h-full flex-col rounded-2xl border border-white/5 bg-[#1A1A1F] p-4 transition hover:border-white/15"
                  >
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-500">
                      <span>{h.source}</span>
                      <span className="font-semibold text-amber-300">{closesText(h)}</span>
                    </div>
                    <p className="mt-2 line-clamp-2 font-semibold leading-snug text-white">{h.title}</p>
                    <div className="mt-auto flex items-center justify-between pt-3 text-xs text-zinc-400">
                      <span className="truncate">
                        {h.prize_pool !== "Not listed" ? h.prize_pool : "Prize not listed"} · {h.mode === "online" ? "Online" : h.city || h.location}
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:text-white" />
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="flex-1" />
        <footer className="mt-16 flex flex-col items-center gap-3 border-t border-white/5 py-8 text-xs text-zinc-500 sm:mt-20 sm:flex-row sm:justify-between">
          <span>
            Built by{" "}
            <a href={profileUrl} target="_blank" rel="noreferrer" className="text-zinc-300 hover:text-white">
              Venky1209
            </a>
            . Data from public listings, checked daily.
          </span>
          <span className="flex items-center gap-4">
            <a href={repoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-white">
              <Star className="h-3.5 w-3.5 text-amber-400" />
              Star the repo
            </a>
            <a href="https://icons8.com/icon/n4PmVb0fsj2t/radar" target="_blank" rel="noreferrer" className="hover:text-white">
              Radar icon by Icons8
            </a>
          </span>
        </footer>
      </div>
    </motion.div>
  );
}
