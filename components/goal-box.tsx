"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { GOAL_EXAMPLES } from "@/lib/goal";

interface GoalBoxProps {
  value?: string;
  onChange?: (value: string) => void; // live updates (dashboard)
  onSubmit?: (value: string) => void; // enter / example click (landing)
  understood?: string[];
  dropped?: string[];
  resultCount?: number;
  autoFocus?: boolean;
  large?: boolean;
}

export function GoalBox({ value, onChange, onSubmit, understood = [], dropped = [], resultCount, autoFocus, large }: GoalBoxProps) {
  const [local, setLocal] = useState(value ?? "");
  const text = value ?? local;

  const set = (next: string) => {
    setLocal(next);
    onChange?.(next);
  };

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    onSubmit?.(text.trim());
  };

  return (
    <div className="w-full">
      <form onSubmit={submit} className="relative" role="search">
        <label htmlFor="goal-input" className={`mb-2 block font-semibold text-white ${large ? "text-base sm:text-lg" : "text-sm"}`}>
          What are you looking for?
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
          <input
            id="goal-input"
            type="search"
            value={text}
            autoFocus={autoFocus}
            autoComplete="off"
            enterKeyHint="search"
            onChange={(event) => set(event.target.value)}
            placeholder='Try "placement", "big cash", "AI online this month"'
            className={`w-full rounded-2xl border border-white/10 bg-[#111114] pl-11 pr-24 text-white placeholder:text-zinc-500 outline-none transition focus:border-amber-400/60 focus:ring-2 focus:ring-amber-400/20 ${
              large ? "h-14 text-base" : "h-12 text-[15px]"
            }`}
          />
          <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
            {text ? (
              <button type="button" onClick={() => set("")} aria-label="Clear" className="rounded-full p-2 text-zinc-500 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            ) : null}
            {onSubmit ? (
              <button type="submit" aria-label="Search" className="rounded-xl bg-white p-2 text-black transition hover:bg-zinc-200">
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </form>

      {text.trim() && (understood.length || dropped.length || resultCount !== undefined) ? (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          {understood.length ? <span className="text-zinc-500">Understood:</span> : <span className="text-zinc-500">No filter words found, ranking by your words.</span>}
          {understood
            .filter((u) => !dropped.includes(u))
            .map((u) => (
              <span key={u} className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-amber-200">
                {u}
              </span>
            ))}
          {dropped.map((d) => (
            <span key={d} className="rounded-full border border-white/10 px-2.5 py-1 text-zinc-500 line-through" title="Nothing matched with this, so it was ignored">
              {d}
            </span>
          ))}
          {dropped.length ? <span className="text-zinc-500">ignored: no event matched everything</span> : null}
          {resultCount !== undefined ? <span className="ml-auto text-zinc-400">{resultCount} matches</span> : null}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {GOAL_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                set(example);
                onSubmit?.(example);
              }}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:border-white/20 hover:text-white"
            >
              {example}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function MatchReasons({ reasons }: { reasons?: string[] }) {
  if (!reasons?.length) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Why this matched">
      {reasons.map((reason) => (
        <li key={reason} className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300 sm:text-xs">
          {reason}
        </li>
      ))}
    </ul>
  );
}
