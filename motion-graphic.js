'use strict';

function graphicTextBounds(settings, frame) {
  const padding = Math.max(8, settings.size * .14);
  return {
    x: Math.max(settings.size * .45, frame.halfWidth) + padding,
    y: frame.halfHeight + padding
  };
}

function drawObliqueCut(ink, settings, message, frame, strength) {
  const bounds = graphicTextBounds(settings, frame);
  const { visibility, maxWidth } = frame;
  const count = 3;
  const slope = .32 * (frame.horizontal > 0 ? -1 : 1);
  const y = bounds.y;
  const skew = y * slope;
  const span = bounds.x + Math.abs(skew);

  if (visibility >= .997) {
    frame.fill();
  } else {
    for (let slice = 0; slice < count; slice++) {
      const order = frame.exiting ? count - 1 - slice : slice;
      const delay = order * .105 * strength;
      const arrive = easing.smooth(clamp((visibility - delay) / (1 - delay), 0, 1));
      const separation = (1 - arrive) * strength;
      const direction = slice % 2 ? -1 : 1;
      const left = -span + 2 * span * slice / count;
      const right = left + 2 * span / count;
      ink.save();
      ink.translate((slice - 1) * settings.size * .36 * separation, direction * settings.size * 1.2 * separation);
      ink.rotate(direction * .13 * separation);
      ink.beginPath();
      ink.moveTo(left - skew, -y);
      ink.lineTo(right - skew, -y);
      ink.lineTo(right + skew, y);
      ink.lineTo(left + skew, y);
      ink.closePath();
      ink.clip();
      ink.globalAlpha = .2 + .8 * arrive;
      frame.fill();
      ink.restore();
    }
  }
  // The accent marks frame type; they would cut across a picture.
  if (visibility > .8 && typeof message === 'string') {
    const length = Math.min(bounds.x * .6, settings.size * .7);
    ink.globalAlpha = .62 * strength * easing.smooth((visibility - .8) * 5);
    ink.lineWidth = Math.max(1, settings.size * .019);
    ink.strokeStyle = settings.color;
    ink.beginPath();
    ink.moveTo(-bounds.x, -y * .68);
    ink.lineTo(-bounds.x + length, -y * .68);
    ink.moveTo(bounds.x - length, y * .68);
    ink.lineTo(bounds.x, y * .68);
    ink.stroke();
  }
}

function drawInkOutline(ink, settings, message, frame, strength) {
  const { maxWidth, visibility, phase } = frame;
  const bounds = graphicTextBounds(settings, frame);
  const energy = (1 - visibility) * strength;
  const direction = frame.horizontal < 0 ? -1 : 1;
  ink.strokeStyle = settings.color;
  ink.lineJoin = 'round';
  ink.lineWidth = Math.max(1.5, settings.size * .017);

  for (let layer = 3; layer >= 1; layer--) {
    const baseSpread = settings.size * .078 * layer * strength;
    const movingSpread = settings.size * .5 * energy * layer;
    const drift = Math.sin(phase * 2.4 + layer * .8) * settings.size * .023 * strength;
    ink.save();
    ink.translate(baseSpread + movingSpread * direction + drift, -(baseSpread + movingSpread) * .64);
    ink.scale(1 + energy * layer * .11, 1 + energy * layer * .1);
    ink.globalAlpha = strength * (.32 - layer * .06) * (.65 + visibility * .35);
    ink.strokeText(message, 0, 0, maxWidth);
    ink.restore();
  }

  ink.globalAlpha = .35 + .6 * strength;
  ink.strokeText(message, 0, 0, maxWidth);
  const fillProgress = 1 - strength * (1 - easing.smooth(visibility));
  const reveal = (2 * (bounds.x + bounds.y * .28) * fillProgress) - bounds.x - bounds.y * .28;
  ink.save();
  if (direction < 0) ink.scale(-1, 1);
  ink.beginPath();
  ink.moveTo(-bounds.x - 1, -bounds.y);
  ink.lineTo(reveal - bounds.y * .28, -bounds.y);
  ink.lineTo(reveal + bounds.y * .28, bounds.y);
  ink.lineTo(-bounds.x - 1, bounds.y);
  ink.closePath();
  ink.clip();
  if (direction < 0) ink.scale(-1, 1);
  ink.globalAlpha = 1;
  ink.fillText(message, 0, 0, maxWidth);
  ink.restore();
}

function drawCounterform(ink, settings, message, frame, strength) {
  const bounds = graphicTextBounds(settings, frame);
  const { maxWidth, visibility } = frame;
  const panelWidth = 2 * bounds.x + settings.size * .65;
  const panelHeight = settings.size * 1.44;
  const reveal = easing.smooth(visibility);
  const solidWidth = panelWidth * (.12 + .88 * reveal);
  const solidHeight = panelHeight * (.38 + .62 * reveal);
  const direction = frame.horizontal || (frame.vertical < 0 ? -1 : 1);
  const center = direction * (panelWidth - solidWidth) / 2;
  const border = Math.max(1.5, settings.size * .018);
  const panelAlpha = Math.min(1, strength * 4);

  if (panelAlpha < 1) {
    ink.globalAlpha = 1 - panelAlpha;
    ink.fillText(message, 0, 0, maxWidth);
  }
  ink.globalAlpha = panelAlpha * (.35 + .65 * reveal);
  ink.fillRect(center - solidWidth / 2, -solidHeight / 2, solidWidth, solidHeight);

  // The translated cutout uses the projection background so it survives the WebGL warp.
  ink.save();
  ink.beginPath();
  ink.rect(center - solidWidth / 2, -solidHeight / 2, solidWidth, solidHeight);
  ink.clip();
  ink.fillStyle = settings.background;
  const titleOffset = direction * settings.size * .55 * strength * (1 - reveal);
  ink.fillText(message, titleOffset, 0, maxWidth);
  ink.restore();

  const trim = settings.size * .12;
  ink.globalAlpha = panelAlpha * reveal * .66;
  ink.fillRect(center - solidWidth / 2 - trim, solidHeight / 2 + trim, solidWidth * .58, border);
  ink.fillRect(center + solidWidth / 2 - solidWidth * .28 + trim, -solidHeight / 2 - trim, solidWidth * .28, border);
}

function drawPrismFold(ink, settings, message, frame, strength) {
  const bounds = graphicTextBounds(settings, frame);
  const { maxWidth, visibility, phase } = frame;
  const energy = strength * (1 - easing.smooth(visibility));
  const pulse = .025 * Math.sin(phase * 2.2) * strength;
  const direction = frame.horizontal < 0 ? -1 : 1;
  const count = 5;
  const bandWidth = 2 * bounds.x / count;
  const faces = [];
  let totalWidth = 0;
  let hingeOffset = 0;

  for (let face = 0; face < count; face++) {
    const order = direction < 0 ? count - 1 - face : face;
    const weight = (order + 1) / count;
    const facing = face % 2 === 0 ? 1 : -1;
    const deformation = energy * (.42 + weight * .58);
    const scale = 1 - deformation * (facing > 0 ? .28 : .7);
    const hingeRise = facing * settings.size * (.46 * deformation + pulse);
    faces.push({ scale, hinge: hingeOffset, hingeRise, facing, deformation });
    totalWidth += bandWidth * scale;
    hingeOffset += hingeRise;
  }

  let x = -totalWidth / 2;
  for (const [index, face] of faces.entries()) {
    const sourceLeft = -bounds.x + index * bandWidth;
    ink.save();
    ink.transform(face.scale, face.hingeRise / bandWidth, 0, 1, x, face.hinge - hingeOffset / 2);
    ink.beginPath();
    const clipOverlap = .65;
    ink.rect(-clipOverlap, -bounds.y, bandWidth + 2 * clipOverlap, 2 * bounds.y);
    ink.clip();
    ink.globalAlpha = 1 - face.deformation * (face.facing > 0 ? .1 : .46);
    frame.fill(-sourceLeft);
    ink.restore();
    x += bandWidth * face.scale;
  }
}

function drawKineticFraming(ink, settings, message, frame, strength) {
  const bounds = graphicTextBounds(settings, frame);
  const { maxWidth, visibility, phase } = frame;
  const settle = easing.cubic(visibility);
  const glide = (1 - settle) * strength;
  const fieldWidth = Math.min(maxWidth * .57, bounds.x + settings.size * .34);
  const fieldHeight = settings.size * (.68 + .25 * settle);
  const sign = frame.horizontal || (frame.vertical < 0 ? -1 : 1);
  const position = sign * glide * settings.size * .54;
  const scale = 1 + 2.65 * glide;
  const breathe = Math.sin(phase * 2.8) * settings.size * .025 * strength;

  ink.save();
  ink.beginPath();
  ink.rect(-fieldWidth, -fieldHeight, fieldWidth * 2, fieldHeight * 2);
  ink.clip();
  ink.translate(position, breathe);
  ink.scale(scale, scale);
  ink.fillText(message, 0, 0, maxWidth);
  ink.restore();

  const inset = Math.min(settings.size * (.35 - .12 * glide), fieldWidth * .45);
  ink.globalAlpha = strength * (.72 + .23 * glide);
  ink.lineWidth = Math.max(1.5, settings.size * .017);
  ink.strokeStyle = settings.color;
  ink.beginPath();
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      ink.moveTo(x * (fieldWidth - inset), y * fieldHeight);
      ink.lineTo(x * fieldWidth, y * fieldHeight);
      ink.lineTo(x * fieldWidth, y * (fieldHeight - inset));
    }
  }
  ink.stroke();
}

const motionGraphicEffects = {
  // `image: true` marks effects that draw only through frame.fill and so work on pictures.
  obliqueCut: { label: 'Diagonal cuts', draw: drawObliqueCut, image: true },
  inkOutline: { label: 'Ink and outline', draw: drawInkOutline },
  counterform: { label: 'Counterform', draw: drawCounterform },
  prismFold: { label: 'Folded prism', draw: drawPrismFold, image: true },
  kineticFraming: { label: 'Kinetic framing', draw: drawKineticFraming }
};
