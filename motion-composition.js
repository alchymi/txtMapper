'use strict';

function compositionLines(message, maxLines) {
  const words = message.split(/\s+/);
  const lines = Math.min(words.length, maxLines);
  return Array.from({ length: lines }, (_, index) =>
    words.slice(Math.floor(index * words.length / lines), Math.floor((index + 1) * words.length / lines)).join(' '));
}

function compositionProgress(visibility, delay) {
  return easing.smooth(clamp((visibility - delay) / (1 - delay), 0, 1));
}

const motionCompositionEffects = {
  wordCascade: {
    label: 'Cascade de mots',
    draw(ink, settings, message, frame, strength) {
      const { visibility, maxWidth, phase, exiting } = frame;
      const lines = compositionLines(message, 5);
      const size = Math.round(clamp(settings.size, 38, lines.length === 1 ? 248 : 152));
      const lineHeight = Math.min(size * 1.12, height * .72 / lines.length);
      const columnWidth = maxWidth * .77;
      ink.font = canvasFont(settings.font, size);
      for (const [index, line] of lines.entries()) {
        const order = exiting ? lines.length - 1 - index : index;
        const progress = compositionProgress(visibility, order * .075);
        const side = index % 2 ? 1 : -1;
        const offset = side * (1 - progress) * strength * maxWidth * .43;
        const y = (index - (lines.length - 1) / 2) * lineHeight;
        const width = Math.min(columnWidth, ink.measureText(line).width);
        const anchor = lines.length === 1 ? 0 : side * (columnWidth - width) * .42;
        const drift = side * Math.sin(phase * 1.5 + index * .7) * 12 * strength;
        ink.save();
        ink.translate(anchor + offset + drift, y);
        ink.beginPath();
        ink.rect(-maxWidth / 2, -lineHeight / 2, maxWidth, lineHeight);
        ink.clip();
        ink.globalAlpha = progress;
        ink.fillText(line, 0, (1 - progress) * lineHeight * .2, columnWidth);
        ink.restore();
      }
    }
  },

  monumental: {
    label: 'Impact monumental',
    draw(ink, settings, message, frame, strength) {
      const { visibility, phase, maxWidth } = frame;
      const progress = compositionProgress(visibility, .02);
      const accent = message.split(/\s+/).reduce((longest, word) => word.length > longest.length ? word : longest, '');
      const titleSize = Math.round(clamp(settings.size * .77, 48, 148));
      const bandWidth = maxWidth * .94;
      const bandHeight = titleSize * 1.32;
      const swell = (1 + (1 - progress) * .43 * strength) * (1 + Math.sin(phase * 1.7) * .035 * strength);
      ink.save();
      ink.beginPath();
      ink.rect(-bandWidth / 2, -height * .31, bandWidth, height * .62);
      ink.clip();
      ink.translate(0, -height * (.16 + (1 - progress) * .13));
      ink.scale(swell, swell);
      ink.globalAlpha = progress * strength * .32;
      ink.font = canvasFont(settings.font, Math.round(height * .48));
      ink.fillText(accent, 0, 0, bandWidth * 1.28);
      ink.restore();

      const titleProgress = compositionProgress(visibility, .16);
      ink.translate(0, height * .15 + (1 - titleProgress) * 85 * strength);
      ink.globalAlpha = titleProgress;
      ink.fillRect(-bandWidth / 2, -bandHeight / 2, bandWidth, bandHeight);
      ink.fillStyle = settings.background;
      ink.font = canvasFont(settings.font, titleSize);
      ink.fillText(message, 0, 0, bandWidth * .89);
    }
  },

  glyphBurst: {
    label: 'Éclats de lettres',
    draw(ink, settings, message, frame, strength) {
      const { visibility, index, maxWidth, exiting } = frame;
      const settle = compositionProgress(visibility, .53);
      const characters = Array.from(graphemeSegmenter.segment(message), item => item.segment);
      // Group very long lines into small chunks to keep per-frame drawing bounded.
      const groupSize = Math.ceil(characters.length / 54);
      const pieces = [];
      for (let offset = 0; offset < characters.length; offset += groupSize) {
        pieces.push(characters.slice(offset, offset + groupSize).join(''));
      }
      if (settle < 1) {
        const widths = pieces.map(piece => ink.measureText(piece).width);
        const totalWidth = widths.reduce((sum, value) => sum + value, 0);
        const compression = Math.min(1, maxWidth / Math.max(1, totalWidth));
        let x = -totalWidth * compression / 2;
        for (const [pieceIndex, piece] of pieces.entries()) {
          const pieceWidth = widths[pieceIndex] * compression;
          const ordinal = pieceIndex * 2.39996 + index * .83;
          const progress = compositionProgress(visibility, (pieceIndex % 7) * .042);
          const scatter = (1 - progress) * strength * (exiting ? -1 : 1);
          const distance = 170 + pieceIndex % 5 * 37;
          if (piece.trim()) {
            ink.save();
            ink.translate(x + pieceWidth / 2 + Math.cos(ordinal) * distance * scatter,
              Math.sin(ordinal) * distance * scatter);
            ink.rotate(Math.sin(ordinal * 2) * scatter * 1.3);
            ink.scale(compression, 1);
            ink.globalAlpha = progress * (1 - settle) * strength;
            ink.fillText(piece, 0, 0);
            ink.restore();
          }
          x += pieceWidth;
        }
      }
      ink.globalAlpha = settle * strength + visibility * (1 - strength);
      ink.fillText(message, 0, 0, maxWidth);
    }
  },

  slantedRibbon: {
    label: 'Presse oblique',
    draw(ink, settings, message, frame, strength) {
      const { visibility, phase, maxWidth } = frame;
      const progress = compositionProgress(visibility, .04);
      const size = Math.round(clamp(settings.size, 56, 211));
      const track = maxWidth * .88;
      const laneHeight = Math.min(height * .17, size * 1.03);
      ink.rotate(-.21 * strength * (1.2 - .2 * progress));
      ink.font = canvasFont(settings.font, size);
      ink.strokeStyle = settings.color;
      ink.lineWidth = Math.max(1, size * .018);
      ink.lineJoin = 'round';
      for (const lane of [-2, -1, 1, 2]) {
        const direction = lane > 0 ? -1 : 1;
        const motion = Math.sin(phase * .9 + lane) * 45 * strength;
        const x = direction * (1 - progress) * maxWidth * .4 * strength + motion;
        const y = lane * laneHeight;
        ink.globalAlpha = progress * strength * (Math.abs(lane) === 1 ? .48 : .30);
        ink.strokeText(message, x, y, track);
      }
      ink.globalAlpha = progress;
      ink.fillText(message, 0, 0, track);
    }
  },

  wordScore: {
    label: 'Partition cinétique',
    draw(ink, settings, message, frame, strength) {
      const { visibility, phase, maxWidth } = frame;
      const words = compositionLines(message, 4);
      const progress = compositionProgress(visibility, .08);
      const scale = clamp(settings.size / 150, .53, 1.28);
      const track = maxWidth * .9;
      const count = Math.max(3, words.length);
      const cellWidth = track / count;
      const cellHeight = 258 * scale;
      const wave = phase * 2.4;
      ink.font = canvasFont(settings.font, Math.round(105 * scale));
      ink.lineWidth = Math.max(1, scale * 2);
      ink.strokeStyle = settings.color;
      for (let index = 0; index < count; index++) {
        const x = (index - (count - 1) / 2) * cellWidth;
        const y = Math.sin(wave - index * 1.22) * 52 * scale * strength;
        const beat = .5 + .5 * Math.cos(wave - index * 1.22);
        const arrive = compositionProgress(visibility, index * .14);
        ink.save();
        ink.translate(x, -46 * scale + y + (1 - arrive) * 165 * strength);
        ink.globalAlpha = arrive * strength * .32;
        ink.strokeRect(-cellWidth * .42, -cellHeight / 2, cellWidth * .84, cellHeight);
        ink.beginPath();
        ink.rect(-cellWidth * .42, -cellHeight / 2, cellWidth * .84, cellHeight);
        ink.clip();
        ink.scale(1, .79 + beat * .38 * strength);
        ink.globalAlpha = arrive * strength * (.43 + beat * .43);
        ink.fillText(words[index % words.length], 0, 0, cellWidth * .73);
        ink.restore();
      }
      ink.globalAlpha = progress;
      ink.font = canvasFont(settings.font, Math.round(64 * scale));
      ink.fillText(message, 0, 187 * scale, track);
    }
  }
};
