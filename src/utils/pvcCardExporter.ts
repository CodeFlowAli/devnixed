import { SchoolBranding } from '../types';

export interface IdCardItemData {
  id: string;
  name: string;
  code: string;
  subtitle: string;
  meta1Label: string;
  meta1Value: string;
  meta2Label: string;
  meta2Value: string;
  phone: string;
  emergencyPhone?: string;
  location: string;
  photoUrl?: string;
  gender?: 'Male' | 'Female';
  validThru?: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  let out = text;
  while (ctx.measureText(out).width > maxWidth && out.length > 3) {
    out = `${out.slice(0, -4)}...`;
  }
  ctx.fillText(out, x, y);
}

/**
 * Generates and downloads a print-ready CR80 PVC ID Card PNG (300 DPI: 1012x638 per side).
 */
export async function downloadPvcIdCardPng(
  item: IdCardItemData,
  branding: SchoolBranding,
  category: 'Student' | 'Teacher' | 'Staff',
  template: 'navy' | 'blue',
  includeBackSide = true
): Promise<void> {
  const cardW = 1012;
  const cardH = 638;
  const gap = 48;
  const pad = 36;

  const canvas = document.createElement('canvas');
  canvas.width = includeBackSide ? cardW * 2 + gap + pad * 2 : cardW + pad * 2;
  canvas.height = cardH + pad * 2;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const primary = template === 'navy' ? '#12151C' : '#0B5ED7';
  const accent = template === 'navy' ? '#246BFD' : '#0F172A';

  // --- FRONT SIDE ---
  const fx = pad;
  const fy = pad;

  ctx.save();
  drawRoundedRect(ctx, fx, fy, cardW, cardH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.clip();

  // Header band
  ctx.fillStyle = primary;
  ctx.fillRect(fx, fy, cardW, 152);
  ctx.fillStyle = accent;
  ctx.fillRect(fx, fy + 144, cardW, 8);

  // School logo badge (uploaded image or monogram fallback)
  drawRoundedRect(ctx, fx + 34, fy + 30, 88, 88, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  const logoImg = branding.logoUrl ? await loadImage(branding.logoUrl) : null;
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, fx + 38, fy + 34, 80, 80, 14);
    ctx.clip();
    ctx.drawImage(logoImg, fx + 38, fy + 34, 80, 80);
    ctx.restore();
  } else {
    ctx.fillStyle = primary;
    ctx.font = '800 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((branding.logoText || 'SCH').slice(0, 4), fx + 78, fy + 85);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, branding.schoolName || 'School Campus', fx + 146, fy + 74, 650);

  ctx.fillStyle = '#DBEAFE';
  ctx.font = '500 18px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, branding.tagline || branding.address, fx + 146, fy + 108, 650);

  // Category tag
  drawRoundedRect(ctx, fx + cardW - 210, fy + 48, 174, 48, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${category.toUpperCase()} ID`, fx + cardW - 123, fy + 79);

  // Portrait frame
  const px = fx + 44;
  const py = fy + 190;
  const pw = 216;
  const ph = 264;
  drawRoundedRect(ctx, px, py, pw, ph, 18);
  ctx.fillStyle = '#EFF4FF';
  ctx.fill();
  ctx.strokeStyle = '#BFDBFE';
  ctx.lineWidth = 3;
  ctx.stroke();

  const photo = item.photoUrl ? await loadImage(item.photoUrl) : null;
  if (photo) {
    ctx.save();
    drawRoundedRect(ctx, px + 4, py + 4, pw - 8, ph - 8, 14);
    ctx.clip();
    ctx.drawImage(photo, px + 4, py + 4, pw - 8, ph - 8);
    ctx.restore();
  } else {
    ctx.fillStyle = primary;
    ctx.font = '800 68px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    const initials = item.name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0] || '')
      .join('')
      .toUpperCase();
    ctx.fillText(initials || 'ID', px + pw / 2, py + ph / 2 + 24);
  }

  // Details column
  const dx = fx + 294;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 38px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, item.name, dx, fy + 236, 670);

  ctx.fillStyle = '#246BFD';
  ctx.font = '700 22px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, item.subtitle, dx, fy + 274, 670);

  const infoRows: [string, string][] = [
    ['ID Number', item.code],
    [item.meta1Label, item.meta1Value],
    [item.meta2Label, item.meta2Value],
    ['Contact', item.phone],
    ['Session', item.validThru || branding.academicSession || 'Active'],
  ];

  let ry = fy + 330;
  infoRows.forEach(([label, val]) => {
    ctx.fillStyle = '#64748B';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${label}:`, dx, ry);

    ctx.fillStyle = '#1E293B';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, val || '—', dx + 165, ry, 505);
    ry += 40;
  });

  // Official Stamp overlay on Front Card
  const stampImg = branding.stampUrl ? await loadImage(branding.stampUrl) : null;
  if (stampImg) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(stampImg, fx + cardW - 220, fy + cardH - 205, 118, 118);
    ctx.restore();
  }

  // Bottom bar
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(fx, fy + cardH - 80, cardW, 80);
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(fx, fy + cardH - 80);
  ctx.lineTo(fx + cardW, fy + cardH - 80);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '600 17px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, `${branding.phone}  |  ${branding.email}`, fx + 44, fy + cardH - 32, 620);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'italic 700 20px Georgia, serif';
  ctx.fillText(branding.principalSignature || branding.principalName, fx + cardW - 44, fy + cardH - 42);
  ctx.font = '600 13px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#64748B';
  ctx.fillText('PRINCIPAL SIGNATURE', fx + cardW - 44, fy + cardH - 20);
  ctx.restore();

  // --- BACK SIDE ---
  if (includeBackSide) {
    const bx = pad + cardW + gap;
    const by = pad;

    ctx.save();
    drawRoundedRect(ctx, bx, by, cardW, cardH, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.clip();

    ctx.fillStyle = primary;
    ctx.fillRect(bx, by, cardW, 88);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('OFFICIAL INSTITUTIONAL TERMS & EMERGENCY DETAILS', bx + 44, by + 54);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('Residential Address:', bx + 44, by + 150);
    ctx.fillStyle = '#334155';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, item.location || 'On school record', bx + 44, by + 184, 920);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('Emergency Contact:', bx + 44, by + 244);
    ctx.fillStyle = '#246BFD';
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(item.emergencyPhone || item.phone || branding.phone, bx + 260, by + 244);

    const rules = [
      '1. This card is the official property of the issuing institution and must be carried on campus.',
      '2. Loss or damage must be reported immediately to the School Administration Office.',
      '3. If found, please return to the campus office address printed below.',
    ];
    let ruleY = by + 320;
    ctx.fillStyle = '#475569';
    ctx.font = '500 19px system-ui, -apple-system, sans-serif';
    rules.forEach((line) => {
      drawTruncatedText(ctx, line, bx + 44, ruleY, 920);
      ruleY += 38;
    });

    if (stampImg) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.drawImage(stampImg, bx + cardW - 180, by + cardH - 255, 118, 118);
      ctx.restore();
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(bx, by + cardH - 132, cardW, 132);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 21px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, branding.schoolName, bx + 44, by + cardH - 86, 920);
    ctx.fillStyle = '#475569';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, branding.address, bx + 44, by + cardH - 54, 920);
    drawTruncatedText(
      ctx,
      `Reg: ${branding.registrationNo || 'Verified'}  |  ${branding.phone}  |  ${branding.email}`,
      bx + 44,
      by + cardH - 24,
      920
    );
    ctx.restore();
  }

  const safeName = item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const link = document.createElement('a');
  link.download = `id-card-${safeName}-${item.code}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/**
 * Generates and downloads a print-ready Official School Profile Card PNG
 * featuring Logo, Stamp, Contact Details, Timings, and subtle corner credit.
 */
export async function downloadSchoolProfileCardPng(branding: SchoolBranding): Promise<void> {
  const width = 1280;
  const height = 760;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background frame
  ctx.fillStyle = '#F6F8FC';
  ctx.fillRect(0, 0, width, height);

  // Main Card
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#DCE4F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, 36, 36, width - 72, height - 72, 24);
  ctx.clip();

  // Header gradient band
  ctx.fillStyle = '#12151C';
  ctx.fillRect(36, 36, width - 72, 190);
  ctx.fillStyle = '#0077F5';
  ctx.fillRect(36, 220, width - 72, 8);

  // School logo box
  drawRoundedRect(ctx, 78, 72, 118, 118, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  const logoImg = branding.logoUrl ? await loadImage(branding.logoUrl) : null;
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, 84, 78, 106, 106, 18);
    ctx.clip();
    ctx.drawImage(logoImg, 84, 78, 106, 106);
    ctx.restore();
  } else {
    ctx.fillStyle = '#12151C';
    ctx.font = '800 38px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((branding.logoText || 'SCH').slice(0, 4), 137, 144);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 40px system-ui, -apple-system, sans-serif';
  drawTruncatedText(ctx, branding.schoolName || 'School Campus', 224, 120, 820);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 20px system-ui, -apple-system, sans-serif';
  drawTruncatedText(
    ctx,
    branding.tagline || 'Official Institutional Profile Card',
    224,
    158,
    820
  );

  ctx.fillStyle = '#93C5FD';
  ctx.font = '700 17px system-ui, -apple-system, sans-serif';
  drawTruncatedText(
    ctx,
    `Session ${branding.academicSession || '2026–2027'}  ·  Reg No: ${branding.registrationNo || 'Registered'}`,
    224,
    190,
    820
  );

  // Two-column institutional metadata
  const rowsLeft: [string, string][] = [
    ['Campus Address', branding.address || '—'],
    ['Phone / Contact', branding.phone || '—'],
    ['Official Email', branding.email || '—'],
    ['Website', branding.website || '—'],
  ];
  const rowsRight: [string, string][] = [
    ['School Timings', branding.schoolTimings || '08:00 AM – 01:45 PM'],
    ['Working Days', branding.workingDays || 'Monday – Saturday'],
    ['Campus Dismissal', branding.dismissalTime || '01:45 PM'],
    ['Principal', branding.principalName || 'Principal'],
  ];

  const drawMetaList = (rows: [string, string][], startX: number, startY: number, maxW: number) => {
    let cy = startY;
    rows.forEach(([label, val]) => {
      ctx.fillStyle = '#64748B';
      ctx.font = '700 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(label.toUpperCase(), startX, cy);

      ctx.fillStyle = '#12151C';
      ctx.font = '600 21px system-ui, -apple-system, sans-serif';
      drawTruncatedText(ctx, val, startX, cy + 29, maxW);
      cy += 78;
    });
  };

  drawMetaList(rowsLeft, 82, 290, 520);
  drawMetaList(rowsRight, 650, 290, 520);

  // Break summary if configured
  const breakSummary =
    branding.breakSchedule && branding.breakSchedule.length > 0
      ? branding.breakSchedule.map((b) => `${b.label} (${b.startTime}–${b.endTime})`).join(' · ')
      : '';
  if (breakSummary) {
    ctx.fillStyle = '#64748B';
    ctx.font = '700 14px system-ui, -apple-system, sans-serif';
    ctx.fillText('BREAK SCHEDULE', 82, 600);
    ctx.fillStyle = '#1E293B';
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    drawTruncatedText(ctx, breakSummary, 82, 626, 760);
  }

  // Official Stamp image or stamp badge
  const stampImg = branding.stampUrl ? await loadImage(branding.stampUrl) : null;
  if (stampImg) {
    ctx.save();
    ctx.drawImage(stampImg, width - 270, height - 245, 148, 148);
    ctx.restore();
  } else {
    ctx.save();
    ctx.strokeStyle = '#0077F5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(width - 195, height - 175, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0077F5';
    ctx.font = '700 12px system-ui, -apple-system, sans-serif';
    ctx.fillText('OFFICIAL', width - 195, height - 180);
    ctx.fillText('STAMP', width - 195, height - 163);
    ctx.restore();
  }

  // Bottom bar
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(36, height - 92, width - 72, 56);
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(36, height - 92);
  ctx.lineTo(width - 36, height - 92);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '500 15px system-ui, -apple-system, sans-serif';
  drawTruncatedText(
    ctx,
    branding.footerNote || `Verified School Record · ${branding.schoolName}`,
    82,
    height - 58,
    820
  );

  // Subtle corner attribution strictly inside the downloaded card PNG
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 13px system-ui, -apple-system, sans-serif';
  ctx.fillText('devnixpro.com', width - 64, height - 58);

  ctx.restore();

  const slug = (branding.schoolName || 'school').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const link = document.createElement('a');
  link.download = `school-profile-card-${slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
