"use client";

import { useState } from "react";
import type { LeaderboardEntry } from "@/types/quiz";

interface LeaderboardPodiumProps {
  entries: LeaderboardEntry[];
  totalQuestions: number;
  totalCount: number;
  showPlayCount: boolean;
  highlightIndex: number;
  hasMore: boolean;
  isLoadingMore: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onLoadMore: () => void;
  hideHeaderBar?: boolean;
  forceExpanded?: boolean;
  myRowId?: string;
}

export function getZoneCutoff(totalLoaded: number): number {
  if (totalLoaded < 4) return Infinity;
  if (totalLoaded === 4) return 3; // Only #4 is in Catch-Up Zone
  if (totalLoaded === 5) return 4; // #5 is in Catch-Up Zone
  // Bottom ~30% (at least 2 people for boards of 6+)
  return Math.max(3, Math.floor(totalLoaded * 0.7));
}

function getMicroGoalText(
  entries: LeaderboardEntry[],
  index: number,
): string | null {
  if (index <= 0) return null;
  const current = entries[index];
  const above = entries[index - 1];
  if (!current || !above) return null;

  const diff = above.score - current.score;
  if (diff <= 0) {
    return `Tied with ${above.player_name} — so close!`;
  }
  return `Just ${diff} ${diff === 1 ? "pt" : "pts"} behind ${above.player_name}`;
}

function getLoseLabel(rank: number, totalCount: number): string {
  if (rank === totalCount && totalCount >= 4) {
    return "Officially a stranger";
  }
  if (rank === totalCount - 1 && totalCount >= 6) {
    return "Barely avoiding last place";
  }
  return "Caught lacking — needs a catch-up";
}

export default function LeaderboardPodium({
  entries,
  totalQuestions,
  totalCount,
  showPlayCount,
  highlightIndex,
  hasMore,
  isLoadingMore,
  isRefreshing,
  onRefresh,
  onLoadMore,
  hideHeaderBar = false,
  forceExpanded = false,
  myRowId = "my-rank-row",
}: LeaderboardPodiumProps) {
  const [showAllMiddle, setShowAllMiddle] = useState(forceExpanded);

  const first = entries[0];
  const second = entries[1];
  const third = entries[2];
  const restEntries = entries.slice(3);

  const shouldShowCount = showPlayCount && totalCount > 5;
  const catchUpStartIndex = getZoneCutoff(entries.length); // 0-based index where Catch-Up Zone begins

  // Determine which indices (3+) to show when collapsed (Neighbor Window pattern!)
  const visibleRestIndices: number[] = [];
  let hiddenBeforeMe = 0;
  let hiddenAfterMe = 0;

  if (showAllMiddle || forceExpanded || restEntries.length <= 4) {
    for (let i = 3; i < entries.length; i++) visibleRestIndices.push(i);
  } else if (highlightIndex >= 3) {
    // Player is ranked #4+ -> always show immediate neighbors around them!
    const winStart = Math.max(3, highlightIndex - 1);
    const winEnd = Math.min(entries.length - 1, highlightIndex + 1);
    hiddenBeforeMe = winStart - 3;
    hiddenAfterMe = entries.length - 1 - winEnd;
    for (let i = winStart; i <= winEnd; i++) visibleRestIndices.push(i);
  } else {
    // Creator or Top 3 viewer -> show #4..#6 with expand prompt
    const end = Math.min(entries.length - 1, 5);
    hiddenAfterMe = entries.length - 1 - end;
    for (let i = 3; i <= end; i++) visibleRestIndices.push(i);
  }

  const podiumSlots: Array<{
    rank: 1 | 2 | 3;
    entry: LeaderboardEntry | undefined;
    index: number;
    roleLabel: string;
    circleSize: string;
    circleStyle: string;
    pillarHeight: string;
    pillarStyle: string;
    numClass: string;
    scoreClass: string;
  }> = [
    {
      rank: 2,
      entry: second,
      index: 1,
      roleLabel: "1st Runner-Up",
      circleSize: "h-[64px] w-[64px]",
      circleStyle:
        "border-[#a795a4] bg-gradient-to-br from-[#faf5f8] via-[#e8dfe7] to-[#cfc0cd] text-[#3a2234] shadow-[0_6px_14px_-6px_rgba(48,20,38,0.35),inset_0_2px_0_rgba(255,255,255,0.85)]",
      pillarHeight: "h-[84px]",
      pillarStyle:
        "bg-gradient-to-b from-[#dfd3dd] to-[#c9b7c6] border-[#b29caf] text-[#3a2234]",
      numClass: "text-[28px]",
      scoreClass: "text-[20px]",
    },
    {
      rank: 1,
      entry: first,
      index: 0,
      roleLabel: "Champion",
      circleSize: "h-[78px] w-[78px]",
      circleStyle:
        "border-[#b8821c] bg-gradient-to-br from-[#fff4cc] via-[#f4cf6e] to-[#d99a2c] text-[#3a1b0e] podium-glow shadow-[inset_0_3px_0_rgba(255,250,235,0.9)]",
      pillarHeight: "h-[116px]",
      pillarStyle:
        "bg-gradient-to-b from-[#f3cf76] via-[#e3b24a] to-[#c98f28] border-[#b07b1d] text-[#361a0c] shadow-[0_10px_24px_-12px_rgba(184,130,28,0.7)]",
      numClass: "text-[34px]",
      scoreClass: "text-[24px]",
    },
    {
      rank: 3,
      entry: third,
      index: 2,
      roleLabel: "2nd Runner-Up",
      circleSize: "h-[60px] w-[60px]",
      circleStyle:
        "border-[#b3747c] bg-gradient-to-br from-[#fceae9] via-[#ebc2c4] to-[#d49aa0] text-[#421f26] shadow-[0_6px_14px_-6px_rgba(68,26,36,0.34),inset_0_2px_0_rgba(255,246,246,0.8)]",
      pillarHeight: "h-[66px]",
      pillarStyle:
        "bg-gradient-to-b from-[#e6bfc4] to-[#cf9ea5] border-[#b88189] text-[#421f26]",
      numClass: "text-[26px]",
      scoreClass: "text-[19px]",
    },
  ];

  const renderRow = (idx: number, showDividerBefore: boolean) => {
    const entry = entries[idx];
    if (!entry) return null;
    const rank = idx + 1;
    const isMe = idx === highlightIndex;
    const isCatchUp = idx >= catchUpStartIndex;
    const isDeadLast = rank === entries.length && entries.length >= 4 && !hasMore;
    const microGoal = isMe ? getMicroGoalText(entries, idx) : null;

    return (
      <div key={entry.id ?? `${entry.player_name}-${entry.created_at}-${rank}`}>
        {showDividerBefore && (
          <div className="my-3 flex items-center gap-2.5">
            <span className="h-[1.5px] flex-1 rounded-full bg-[#c98899]/55" />
            <span className="rounded-full border border-[#c98899]/55 bg-[#f2dce2] px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.08em] text-[#8a334a] uppercase">
              Catch-Up Zone
            </span>
            <span className="h-[1.5px] flex-1 rounded-full bg-[#c98899]/55" />
          </div>
        )}

        <div
          id={isMe ? myRowId : undefined}
          className={`flex items-center justify-between gap-3 rounded-2xl border-2 px-3.5 py-2.5 transition ${
            isMe && isCatchUp
              ? "border-[#a6425c] bg-[#f4d6df] loser-row-glow"
              : isMe
                ? "border-[#743a64] bg-[#eedee9] shadow-[0_3px_0_rgba(88,42,75,0.2)]"
                : isCatchUp
                  ? "border-[#d8b7c0] bg-[#f2e2e6]"
                  : "border-snow-border bg-[#f8f2eb]"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold ${
                isMe && isCatchUp
                  ? "bg-[#9c344f] text-[#fff4f7]"
                  : isMe
                    ? "bg-[#643056] text-[#fcf3f6]"
                    : isCatchUp
                      ? "bg-[#e3c2cb] text-[#7c3548]"
                      : "bg-[#e3d2c0] text-cocoa-soft"
              }`}
            >
              {rank}
            </span>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`truncate text-[14.5px] font-bold ${
                    isCatchUp && !isMe ? "text-[#59343e]" : "text-cocoa"
                  }`}
                >
                  {entry.player_name}
                </span>
                {isMe && (
                  <span
                    className={`shrink-0 text-[11px] font-extrabold ${
                      isCatchUp ? "text-[#9c344f]" : "text-[#643056]"
                    }`}
                  >
                    (You)
                  </span>
                )}
              </div>

              {isMe && (microGoal || isCatchUp) && (
                <p
                  className={`mt-0.5 text-[11px] font-bold ${
                    isCatchUp ? "text-[#8e3049]" : "text-[#643056]"
                  }`}
                >
                  {isCatchUp ? `${getLoseLabel(rank, totalCount)}${microGoal ? ` · ${microGoal}` : ""}` : microGoal}
                </p>
              )}

              {!isMe && isDeadLast && (
                <p className="mt-0.5 text-[11px] font-bold text-[#8c4b5d]">
                  Last place
                </p>
              )}
            </div>
          </div>

          <span
            className={`font-display shrink-0 text-[16px] font-bold ${
              isCatchUp && !isMe ? "text-[#6e3a48]" : "text-cocoa"
            }`}
          >
            {entry.score}
            <span className="text-[12px] text-cocoa-muted">
              /{totalQuestions}
            </span>
          </span>
        </div>
      </div>
    );
  };

  const hasExpandedToggle = hiddenBeforeMe > 0 || hiddenAfterMe > 0;

  return (
    <div className="space-y-4">
      {!hideHeaderBar && (
        <div
          className={`flex items-center px-1 ${
            shouldShowCount ? "justify-between" : "justify-end"
          }`}
        >
          {shouldShowCount && (
            <span className="text-[12px] font-bold text-cocoa-muted">
              {totalCount} friends played
            </span>
          )}
          <button
            type="button"
            disabled={isRefreshing}
            onClick={onRefresh}
            className="cursor-pointer rounded-full border border-snow-border bg-[#f8f2eb] px-3 py-1 text-[11.5px] font-extrabold text-cocoa transition hover:border-[#743a64] hover:text-[#743a64] disabled:opacity-60"
          >
            {isRefreshing ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-snow-border bg-[#f8f2eb]/75 py-8 text-center">
          <p className="font-display text-[17px] font-bold text-cocoa-soft">
            The podium is waiting!
          </p>
          <p className="mt-1 text-[12.5px] font-semibold text-cocoa-muted">
            Share the link to crown your first champion.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Zone Header */}
          <div className="flex items-center gap-2.5 px-1">
            <span className="h-[1.5px] flex-1 rounded-full bg-[#c99535]/45" />
            <span className="text-[10.5px] font-extrabold tracking-[0.12em] text-[#9c6f18] uppercase">
              Inner Circle
            </span>
            <span className="h-[1.5px] flex-1 rounded-full bg-[#c99535]/45" />
          </div>

          {/* Stepped Podium Pillars (#2 left, #1 tallest gold center, #3 right) */}
          <div className="grid grid-cols-3 items-end gap-2 pt-3">
            {podiumSlots.map((slot) => {
              const isMe = slot.entry && slot.index === highlightIndex;
              return (
                <div
                  key={slot.rank}
                  className="flex min-w-0 flex-col items-center text-center"
                >
                  {/* Circle medallion resting above the stepped pillar */}
                  <div className="relative z-10 -mb-5 flex items-center justify-center">
                    {slot.entry && slot.rank === 1 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-[#d99a2c]/40"
                      />
                    )}
                    {slot.entry ? (
                      <div
                        className={`flex items-center justify-center rounded-full border-[3px] ${slot.circleSize} ${slot.circleStyle} ${
                          isMe ? "ring-4 ring-[#8e2e3e]/50" : ""
                        }`}
                      >
                        <span
                          className={`font-display leading-none font-bold select-none ${slot.numClass}`}
                        >
                          {slot.rank}
                        </span>
                      </div>
                    ) : (
                      <div
                        className={`flex items-center justify-center rounded-full border-2 border-dashed border-snow-lip bg-[#f5ede5] ${slot.circleSize}`}
                      >
                        <span
                          className={`font-display leading-none font-bold text-cocoa-muted/40 ${slot.numClass}`}
                        >
                          {slot.rank}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Raised stepped pillar */}
                  <div
                    className={`flex w-full flex-col items-center justify-end rounded-t-[20px] rounded-b-[10px] border-2 px-1.5 pt-7 pb-2.5 ${
                      slot.pillarHeight
                    } ${
                      slot.entry
                        ? slot.pillarStyle
                        : "border-dashed border-snow-lip/70 bg-[#f6eee6]/55 text-cocoa-muted/65"
                    }`}
                  >
                    {slot.entry ? (
                      <>
                        <span className="max-w-full truncate text-[12.5px] leading-tight font-extrabold">
                          {slot.entry.player_name}
                        </span>
                        {isMe && (
                          <span className="text-[10px] leading-tight font-extrabold text-[#8e2e3e]">
                            (You)
                          </span>
                        )}
                        <span
                          className={`font-display mt-0.5 leading-none font-bold ${slot.scoreClass}`}
                        >
                          {slot.entry.score}
                          <span className="text-[11px] font-semibold opacity-70">
                            /{totalQuestions}
                          </span>
                        </span>
                      </>
                    ) : (
                      <span className="text-[11px] font-bold opacity-65">
                        Open
                      </span>
                    )}
                  </div>

                  <span className="mt-1.5 text-[9.5px] leading-tight font-extrabold tracking-[0.04em] text-cocoa-muted uppercase">
                    {slot.roleLabel}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Ranks 4+ with Mid Crew / Neighbor Window / Catch-Up Zone */}
          {restEntries.length > 0 && (
            <div className="space-y-2 border-t border-snow-border/80 pt-3.5">
              {/* Header if first visible row isn't already in Catch-Up Zone */}
              {visibleRestIndices[0] !== undefined &&
                visibleRestIndices[0] < catchUpStartIndex && (
                  <p className="px-1 text-[10px] font-extrabold tracking-[0.1em] text-cocoa-muted uppercase">
                    Mid Crew
                  </p>
                )}

              {hiddenBeforeMe > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllMiddle(true)}
                  className="flex min-h-[38px] w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-snow-lip bg-[#f5ede5]/80 text-[12px] font-extrabold text-[#643056] transition hover:border-[#743a64] hover:bg-[#eee0ea]"
                >
                  ··· {hiddenBeforeMe}{" "}
                  {hiddenBeforeMe === 1 ? "friend" : "friends"} above (tap to
                  show all) ···
                </button>
              )}

              {visibleRestIndices.map((idx, pos) => {
                const prevIdx = pos === 0 ? -1 : visibleRestIndices[pos - 1];
                const crossedIntoCatchUp =
                  idx >= catchUpStartIndex &&
                  (prevIdx === -1 || prevIdx < catchUpStartIndex);
                return renderRow(idx, crossedIntoCatchUp);
              })}

              {hiddenAfterMe > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllMiddle(true)}
                  className="flex min-h-[38px] w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-snow-lip bg-[#f5ede5]/80 text-[12px] font-extrabold text-[#643056] transition hover:border-[#743a64] hover:bg-[#eee0ea]"
                >
                  ··· {hiddenAfterMe} more{" "}
                  {hiddenAfterMe === 1 ? "friend" : "friends"} (tap to show all)
                  ···
                </button>
              )}

              {showAllMiddle && !forceExpanded && !hasExpandedToggle && restEntries.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllMiddle(false)}
                  className="w-full cursor-pointer py-1 text-center text-[12px] font-extrabold text-[#643056] hover:underline"
                >
                  Show compact view ▲
                </button>
              )}
            </div>
          )}

          {hasMore && (
            <button
              type="button"
              disabled={isLoadingMore}
              onClick={onLoadMore}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-2xl border-2 border-snow-border bg-[#f8f2eb] text-[13.5px] font-extrabold text-cocoa transition hover:border-[#743a64] hover:text-[#743a64] disabled:opacity-60"
            >
              {isLoadingMore
                ? "Loading more…"
                : `Load more (${entries.length} of ${totalCount})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
