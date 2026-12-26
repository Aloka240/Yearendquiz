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
  onLoadMore: () => void;
  hideHeaderBar?: boolean;
  forceExpanded?: boolean;
  myRowId?: string;
}

function getGapNote(
  entries: LeaderboardEntry[],
  index: number,
): string | null {
  if (index <= 0) return null;
  const current = entries[index];
  const above = entries[index - 1];
  if (!current || !above) return null;

  const diff = above.score - current.score;
  if (diff <= 0) {
    return `Tied with ${above.player_name}`;
  }
  return `${diff} ${diff === 1 ? "pt" : "pts"} behind ${above.player_name}`;
}

export default function LeaderboardPodium({
  entries,
  totalQuestions,
  totalCount,
  showPlayCount,
  highlightIndex,
  hasMore,
  isLoadingMore,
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

  const visibleRestIndices: number[] = [];
  let hiddenBeforeMe = 0;
  let hiddenAfterMe = 0;

  if (showAllMiddle || forceExpanded || restEntries.length <= 4) {
    for (let i = 3; i < entries.length; i++) visibleRestIndices.push(i);
  } else if (highlightIndex >= 3) {
    const winStart = Math.max(3, highlightIndex - 1);
    const winEnd = Math.min(entries.length - 1, highlightIndex + 1);
    hiddenBeforeMe = winStart - 3;
    hiddenAfterMe = entries.length - 1 - winEnd;
    for (let i = winStart; i <= winEnd; i++) visibleRestIndices.push(i);
  } else {
    const end = Math.min(entries.length - 1, 5);
    hiddenAfterMe = entries.length - 1 - end;
    for (let i = 3; i <= end; i++) visibleRestIndices.push(i);
  }

  const podiumSlots: Array<{
    rank: 1 | 2 | 3;
    roleLabel: string;
    entry: LeaderboardEntry | undefined;
    index: number;
    badgeStyle: string;
    pillarHeight: string;
    pillarStyle: string;
    nameClass: string;
    scoreClass: string;
  }> = [
    {
      rank: 2,
      roleLabel: "1st Runner-Up",
      entry: second,
      index: 1,
      badgeStyle:
        "border-[#9e8ea0] bg-gradient-to-br from-[#faf7fa] to-[#dcd2de] text-[#3a2234]",
      pillarHeight: "min-h-[98px]",
      pillarStyle:
        "border-[#b29caf] bg-gradient-to-b from-[#e5dbe4] to-[#d1c1cf] text-[#3a2234]",
      nameClass: "text-[14.5px]",
      scoreClass: "text-[19px]",
    },
    {
      rank: 1,
      roleLabel: "Champion",
      entry: first,
      index: 0,
      badgeStyle:
        "border-[#b8821c] bg-gradient-to-br from-[#fff4cc] to-[#e9b64c] text-[#3a1b0e] shadow-sm",
      pillarHeight: "min-h-[120px]",
      pillarStyle:
        "border-[#b07b1d] bg-gradient-to-b from-[#f5d580] via-[#e5b54f] to-[#d0952c] text-[#361a0c]",
      nameClass: "text-[15.5px]",
      scoreClass: "text-[22px]",
    },
    {
      rank: 3,
      roleLabel: "2nd Runner-Up",
      entry: third,
      index: 2,
      badgeStyle:
        "border-[#b37b82] bg-gradient-to-br from-[#fcf0f0] to-[#e4bec2] text-[#421f26]",
      pillarHeight: "min-h-[86px]",
      pillarStyle:
        "border-[#b88189] bg-gradient-to-b from-[#ebd0d3] to-[#d9aeb4] text-[#421f26]",
      nameClass: "text-[14.5px]",
      scoreClass: "text-[18px]",
    },
  ];

  const renderRow = (idx: number) => {
    const entry = entries[idx];
    if (!entry) return null;
    const rank = idx + 1;
    const isMe = idx === highlightIndex;
    const gapNote = isMe ? getGapNote(entries, idx) : null;

    return (
      <div
        key={entry.id ?? `${entry.player_name}-${entry.created_at}-${rank}`}
        id={isMe ? myRowId : undefined}
        className={`flex items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 transition ${
          isMe
            ? "border-[#743a64] bg-[#efe2ec]"
            : "border-snow-border bg-[#f8f2eb]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[12px] font-extrabold ${
              isMe
                ? "bg-[#643056] text-[#fcf3f6]"
                : "bg-[#e3d2c0] text-cocoa-soft"
            }`}
          >
            {rank}
          </span>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[15.5px] font-bold text-cocoa">
                {entry.player_name}
              </span>
              {isMe && (
                <span className="shrink-0 rounded-md bg-[#643056]/15 px-1.5 py-0.5 text-[10px] leading-none font-extrabold text-[#643056]">
                  You
                </span>
              )}
            </div>

            {isMe && gapNote && (
              <p className="mt-0.5 text-[11.5px] font-semibold text-[#643056]">
                {gapNote}
              </p>
            )}
          </div>
        </div>

        <span className="font-display shrink-0 text-[16px] font-bold text-cocoa">
          {entry.score}
          <span className="text-[12px] text-cocoa-muted">
            /{totalQuestions}
          </span>
        </span>
      </div>
    );
  };

  const hasExpandedToggle = hiddenBeforeMe > 0 || hiddenAfterMe > 0;

  return (
    <div className="space-y-4">
      {!hideHeaderBar && shouldShowCount && (
        <p className="text-center text-[12px] font-bold text-cocoa-muted">
          {totalCount} friends played
        </p>
      )}

      {entries.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-snow-border bg-[#f8f2eb]/75 py-8 text-center">
          <p className="font-display text-[17px] font-bold text-cocoa-soft">
            No scores yet
          </p>
          <p className="mt-1 text-[12.5px] font-semibold text-cocoa-muted">
            Share the link to get the first score on the board.
          </p>
        </div>
      ) : (
        <>
          {/* Grounded Stepped Podium (#2 left, #1 tallest center, #3 right) */}
          <div>
            <div className="grid grid-cols-3 items-end gap-2 border-b-2 border-snow-border/90 pt-1">
              {podiumSlots.map((slot) => {
                const isMe = slot.entry && slot.index === highlightIndex;
                return (
                  <div
                    key={slot.rank}
                    className="flex min-w-0 flex-col items-center text-center"
                  >
                    {/* Rank badge positioned cleanly above each pedestal (zero overlap) */}
                    <div
                      className={`font-display mb-2 flex h-8 w-8 items-center justify-center rounded-[10px] border-2 text-[16px] font-bold select-none ${
                        slot.entry
                          ? `${slot.badgeStyle} ${isMe ? "ring-2 ring-[#743a64]/55 ring-offset-1 ring-offset-[#efe4d8]" : ""}`
                          : "border-dashed border-snow-lip/80 bg-[#f6eee6] text-cocoa-muted/45"
                      }`}
                    >
                      {slot.rank}
                    </div>

                    {/* Flat-bottom stepped pedestal resting on the baseline */}
                    <div
                      className={`flex w-full flex-col items-center justify-center rounded-t-[16px] border-2 border-b-0 px-2 py-2.5 ${
                        slot.pillarHeight
                      } ${
                        slot.entry
                          ? slot.pillarStyle
                          : "border-dashed border-snow-lip/70 bg-[#f6eee6]/55 text-cocoa-muted/65"
                      }`}
                    >
                      {slot.entry ? (
                        <>
                          <span
                            className={`max-w-full truncate leading-snug font-extrabold ${slot.nameClass}`}
                          >
                            {slot.entry.player_name}
                          </span>
                          {isMe && (
                            <span className="mt-0.5 inline-block rounded-md bg-[#3a1921]/14 px-1.5 py-0.5 text-[10px] leading-none font-extrabold text-[#3a1921]">
                              You
                            </span>
                          )}
                          <span
                            className={`font-display mt-1 leading-none font-bold ${slot.scoreClass}`}
                          >
                            {slot.entry.score}
                            <span className="text-[11px] font-semibold opacity-70">
                              /{totalQuestions}
                            </span>
                          </span>
                        </>
                      ) : (
                        <span className="text-[12px] font-bold opacity-55">
                          Open
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Role Labels aligned under each pedestal */}
            <div className="grid grid-cols-3 gap-2 pt-1.5 text-center">
              {podiumSlots.map((slot) => (
                <span
                  key={slot.rank}
                  className="text-[10px] leading-tight font-extrabold tracking-[0.04em] text-cocoa-muted uppercase"
                >
                  {slot.roleLabel}
                </span>
              ))}
            </div>
          </div>

          {/* Ranks 4+ */}
          {restEntries.length > 0 && (
            <div className="space-y-2 pt-1">
              {hiddenBeforeMe > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllMiddle(true)}
                  className="flex min-h-[38px] w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-snow-lip bg-[#f5ede5]/80 text-[12px] font-bold text-[#643056] transition hover:border-[#743a64] hover:bg-[#eee0ea]"
                >
                  Show {hiddenBeforeMe}{" "}
                  {hiddenBeforeMe === 1 ? "player" : "players"} above
                </button>
              )}

              {visibleRestIndices.map((idx) => renderRow(idx))}

              {hiddenAfterMe > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllMiddle(true)}
                  className="flex min-h-[38px] w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-snow-lip bg-[#f5ede5]/80 text-[12px] font-bold text-[#643056] transition hover:border-[#743a64] hover:bg-[#eee0ea]"
                >
                  Show {hiddenAfterMe} more
                </button>
              )}

              {showAllMiddle &&
                !forceExpanded &&
                !hasExpandedToggle &&
                restEntries.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMiddle(false)}
                    className="w-full cursor-pointer py-1 text-center text-[12px] font-bold text-[#643056] hover:underline"
                  >
                    Show less
                  </button>
                )}
            </div>
          )}

          {hasMore && (
            <button
              type="button"
              disabled={isLoadingMore}
              onClick={onLoadMore}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-xl border-2 border-snow-border bg-[#f8f2eb] text-[13.5px] font-bold text-cocoa transition hover:border-[#743a64] hover:text-[#743a64] disabled:opacity-60"
            >
              {isLoadingMore
                ? "Loading…"
                : `Load more (${entries.length} of ${totalCount})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
