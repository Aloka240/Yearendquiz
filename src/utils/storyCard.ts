export interface StoryCardOptions {
  playerName: string;
  creatorName: string;
  score: number;
  total: number;
  badgeLabel: string;
  badgeTagline: string;
  shareLabel?: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: string,
) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawSparkle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size);
  ctx.quadraticCurveTo(cx + size * 0.16, cy - size * 0.16, cx + size, cy);
  ctx.quadraticCurveTo(cx + size * 0.16, cy + size * 0.16, cx, cy + size);
  ctx.quadraticCurveTo(cx - size * 0.16, cy + size * 0.16, cx - size, cy);
  ctx.quadraticCurveTo(cx - size * 0.16, cy - size * 0.16, cx, cy - size);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = testLine;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function getFontFamily(kind: "display" | "body"): string {
  const styles = getComputedStyle(document.documentElement);
  if (kind === "display") {
    const loaded = styles.getPropertyValue("--font-fredoka").trim();
    return loaded
      ? `${loaded}, "Fredoka", ui-rounded, system-ui, sans-serif`
      : `"Fredoka", ui-rounded, system-ui, sans-serif`;
  }
  const loaded = styles.getPropertyValue("--font-nunito").trim();
  return loaded
    ? `${loaded}, "Nunito", ui-rounded, system-ui, sans-serif`
    : `"Nunito", ui-rounded, system-ui, sans-serif`;
}

export async function downloadStoryCard(
  options: StoryCardOptions,
): Promise<void> {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with fallback fonts if font loading fails.
    }
  }

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  const displayFont = getFontFamily("display");
  const bodyFont = getFontFamily("body");

  // 1. Dark Winter Wine Gradient Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, "#461e28");
  bgGrad.addColorStop(0.5, "#34161e");
  bgGrad.addColorStop(1, "#1e0b10");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft warm ambient glows
  const topGlow = ctx.createRadialGradient(540, 260, 40, 540, 260, 680);
  topGlow.addColorStop(0, "rgba(216, 178, 110, 0.22)");
  topGlow.addColorStop(1, "rgba(216, 178, 110, 0)");
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  const bottomGlow = ctx.createRadialGradient(540, 1680, 60, 540, 1680, 640);
  bottomGlow.addColorStop(0, "rgba(163, 53, 72, 0.28)");
  bottomGlow.addColorStop(1, "rgba(163, 53, 72, 0)");
  ctx.fillStyle = bottomGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative stars & sparkles
  drawSparkle(ctx, 148, 220, 24, "rgba(216, 178, 110, 0.65)");
  drawSparkle(ctx, 932, 310, 18, "rgba(242, 231, 216, 0.50)");
  drawStar(ctx, 180, 1560, 16, 7, "rgba(216, 178, 110, 0.45)");
  drawSparkle(ctx, 900, 1500, 26, "rgba(216, 178, 110, 0.55)");
  drawStar(ctx, 880, 1680, 11, 5, "rgba(242, 231, 216, 0.35)");

  // 2. Top Brand Header
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 84px ${displayFont}`;
  const partA = "Day Ones ";
  const partB = "'26";
  const partAWidth = ctx.measureText(partA).width;
  const partBWidth = ctx.measureText(partB).width;
  const titleStartX = width / 2 - (partAWidth + partBWidth) / 2;

  ctx.textAlign = "left";
  ctx.fillStyle = "#f2e7d8";
  ctx.fillText(partA, titleStartX, 278);
  ctx.fillStyle = "#d8b26e";
  ctx.fillText(partB, titleStartX + partAWidth, 278);

  // Divider with center star
  ctx.strokeStyle = "rgba(216, 178, 110, 0.45)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(310, 360);
  ctx.lineTo(492, 360);
  ctx.moveTo(588, 360);
  ctx.lineTo(770, 360);
  ctx.stroke();
  drawStar(ctx, width / 2, 360, 22, 10, "#d8b26e");

  // 3. Center Warm Parchment Scorecard
  const cardX = 100;
  const cardY = 470;
  const cardW = 880;
  const cardH = 920;
  const cardR = 64;

  // Tactile lip shadow
  ctx.fillStyle = "rgba(20, 6, 10, 0.48)";
  drawRoundedRect(ctx, cardX, cardY + 20, cardW, cardH, cardR);
  ctx.fill();

  const cardGrad = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
  cardGrad.addColorStop(0, "#efe1d2");
  cardGrad.addColorStop(1, "#e2cfbd");
  ctx.fillStyle = cardGrad;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, cardR);
  ctx.fill();

  ctx.strokeStyle = "rgba(216, 178, 110, 0.65)";
  ctx.lineWidth = 5;
  ctx.stroke();

  // Rank Badge Pill inside card
  const badgeText = options.badgeLabel.toUpperCase();
  ctx.font = `800 30px ${bodyFont}`;
  const badgeTextW = ctx.measureText(badgeText).width;
  const pillW = Math.min(cardW - 100, badgeTextW + 128);
  const pillH = 74;
  const pillX = width / 2 - pillW / 2;
  const pillY = cardY + 98;

  ctx.fillStyle = "#edd7a6";
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999);
  ctx.fill();
  ctx.strokeStyle = "#a87e34";
  ctx.lineWidth = 3;
  ctx.stroke();

  drawStar(ctx, pillX + 44, pillY + pillH / 2, 16, 7, "#a87e34");
  ctx.textAlign = "center";
  ctx.fillStyle = "#3a1921";
  ctx.fillText(badgeText, width / 2 + 16, pillY + pillH / 2 + 2);

  // Big Score
  const scoreY = cardY + 345;
  const scoreStr = String(options.score);
  const totalStr = ` / ${options.total}`;
  ctx.font = `700 212px ${displayFont}`;
  const scoreW = ctx.measureText(scoreStr).width;
  ctx.font = `700 104px ${displayFont}`;
  const totalW = ctx.measureText(totalStr).width;
  const totalStartX = width / 2 - (scoreW + totalW) / 2;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 212px ${displayFont}`;
  ctx.fillStyle = "#3a1921";
  ctx.fillText(scoreStr, totalStartX, scoreY);

  ctx.font = `700 104px ${displayFont}`;
  ctx.fillStyle = "#8a6267";
  ctx.fillText(totalStr, totalStartX + scoreW, scoreY - 22);

  // Soft gold bar under score
  ctx.fillStyle = "#cfa761";
  drawRoundedRect(ctx, width / 2 - 90, cardY + 412, 180, 10, 999);
  ctx.fill();

  // Headline: "[player_name] scored X/10 on [creator_name]'s 2026 Quiz"
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 48px ${displayFont}`;
  ctx.fillStyle = "#3a1921";
  const summary = `${options.playerName} scored ${options.score}/${options.total} on ${options.creatorName}'s 2026 Quiz`;
  const lines = wrapText(ctx, summary, cardW - 120).slice(0, 3);
  const lineHeight = 66;
  const textStartY = cardY + 555 - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, textStartY + i * lineHeight);
  });

  // Subtle tagline inside card
  ctx.font = `700 34px ${bodyFont}`;
  ctx.fillStyle = "#8f3542";
  const tagLines = wrapText(ctx, options.badgeTagline, cardW - 140).slice(0, 2);
  tagLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, cardY + 785 + i * 44);
  });

  // 4. Bottom Viral Hook & Clean Branding
  ctx.textAlign = "center";
  ctx.font = `600 40px ${displayFont}`;
  ctx.fillStyle = "#f2e7d8";
  ctx.fillText("Think you can beat this score?", width / 2, 1560);

  // Clean pill brand mark
  const footerText = "DAY ONES '26  •  FRIENDSHIP QUIZ";
  ctx.font = `800 28px ${bodyFont}`;
  const footerW = ctx.measureText(footerText).width + 90;
  ctx.fillStyle = "rgba(216, 178, 110, 0.16)";
  drawRoundedRect(ctx, width / 2 - footerW / 2, 1630, footerW, 74, 999);
  ctx.fill();
  ctx.strokeStyle = "rgba(216, 178, 110, 0.45)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#e8d2a5";
  ctx.fillText(footerText, width / 2, 1668);

  if (options.shareLabel) {
    ctx.font = `600 28px ${bodyFont}`;
    ctx.fillStyle = "rgba(242, 231, 216, 0.68)";
    ctx.fillText(options.shareLabel, width / 2, 1765);
  }

  // Trigger PNG download
  const safeName =
    options.playerName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "score";
  const fileName = `day-ones-2026-${safeName}.png`;

  await new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        resolve();
        return;
      }

      try {
        const dataUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        resolve();
      } catch (err) {
        reject(err);
      }
    }, "image/png");
  });
}
