const stage = document.getElementById('heartTextGrid');
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
stage.appendChild(canvas);

const phrase = 'I love you';
const sampleCount = 2200;
const lanes = [
  { offset: -30, alpha: 0.2, size: 0.88, gap: 43, shift: 6 },
  { offset: -24, alpha: 0.3, size: 0.9, gap: 42, shift: 0 },
  { offset: -18, alpha: 0.46, size: 0.94, gap: 41, shift: 18 },
  { offset: -11, alpha: 0.72, size: 0.98, gap: 40, shift: 36 },
  { offset: -4, alpha: 1, size: 1.02, gap: 39, shift: 10 },
  { offset: 3, alpha: 0.9, size: 1, gap: 39, shift: 28 },
  { offset: 10, alpha: 0.7, size: 0.96, gap: 40, shift: 45 },
  { offset: 17, alpha: 0.5, size: 0.94, gap: 41, shift: 16 },
  { offset: 24, alpha: 0.32, size: 0.9, gap: 42, shift: 32 },
  { offset: 30, alpha: 0.2, size: 0.88, gap: 43, shift: 22 },
];
const zoneSegments = [
  { name: 'bottomPoint', start: 0, end: 0.018 },
  { name: 'bottomTip', start: 0.018, end: 0.055 },
  { name: 'lowerLeft', start: 0.055, end: 0.1 },
  { name: 'leftDense', start: 0.1, end: 0.27 },
  { name: 'leftPeakApproach', start: 0.27, end: 0.4 },
  { name: 'topLeftNotch', start: 0.4, end: 0.5 },
  { name: 'topRightPeak', start: 0.5, end: 0.63 },
  { name: 'rightDense', start: 0.63, end: 0.82 },
  { name: 'lowerRight', start: 0.82, end: 0.945 },
  { name: 'bottomTip', start: 0.945, end: 0.982 },
  { name: 'bottomPoint', start: 0.982, end: 1 },
];

let width = 0;
let height = 0;
let dpr = 1;
let paths = [];

function heartPoint(t) {
  const x = 16 * Math.sin(t) ** 3;
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  const tip = Math.max(0, -Math.cos(t));
  const bottomDelta = Math.atan2(Math.sin(t - Math.PI), Math.cos(t - Math.PI));
  const vZone = Math.max(0, 1 - Math.abs(bottomDelta) / 0.92);
  const vBlend = vZone ** 2.6;
  const vX = bottomDelta * 18.5;
  const vY = -20.8 + Math.abs(bottomDelta) * 8.1;

  return {
    x: x * (1 - vBlend) + vX * vBlend,
    y: (y - tip ** 18 * 2.4) * (1 - vBlend) + vY * vBlend,
  };
}

function normalize(x, y) {
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

function buildPath(lane) {
  const scale = Math.min(width / 42, height / 39);
  const centerX = width * 0.5;
  const centerY = height * 0.53;
  const points = [];
  const distances = [0];
  let totalLength = 0;

  for (let i = 0; i <= sampleCount; i += 1) {
    const t = Math.PI + (i / sampleCount) * Math.PI * 2;
    const point = heartPoint(t);
    const next = heartPoint(t + 0.006);
    const prev = heartPoint(t - 0.006);
    const tangent = normalize((next.x - prev.x) * scale, -(next.y - prev.y) * scale);
    const normal = { x: -tangent.y, y: tangent.x };
    const bottomDelta = Math.atan2(Math.sin(t - Math.PI), Math.cos(t - Math.PI));
    const bottomTaper = Math.max(0, 1 - Math.abs(bottomDelta) / 0.78) ** 2.4;
    const laneOffset = lane.offset * (1 - bottomTaper * 0.96);
    const x = centerX + point.x * scale + normal.x * laneOffset;
    const y = centerY - point.y * scale + normal.y * laneOffset;

    if (points.length) {
      const before = points[points.length - 1];
      totalLength += Math.hypot(x - before.x, y - before.y);
      distances.push(totalLength);
    }

    points.push({
      x,
      y,
      angle: Math.atan2(tangent.y, tangent.x),
    });
  }

  return { ...lane, points, distances, totalLength };
}

function pointAt(path, distance) {
  const wrapped = ((distance % path.totalLength) + path.totalLength) % path.totalLength;
  let low = 0;
  let high = path.distances.length - 1;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (path.distances[middle] < wrapped) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  const index = Math.max(1, low);
  const distanceA = path.distances[index - 1];
  const distanceB = path.distances[index];
  const ratio = distanceB === distanceA ? 0 : (wrapped - distanceA) / (distanceB - distanceA);
  const a = path.points[index - 1];
  const b = path.points[index];

  return {
    x: a.x + (b.x - a.x) * ratio,
    y: a.y + (b.y - a.y) * ratio,
    angle: a.angle + (b.angle - a.angle) * ratio,
    progress: wrapped / path.totalLength,
  };
}

function resizeCanvas() {
  const rect = stage.getBoundingClientRect();
  width = rect.width;
  height = rect.height;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paths = lanes.map(buildPath);
}

function zoneForProgress(progress) {
  if (progress < 0.018 || progress >= 0.982) return 'bottomPoint';
  if (progress < 0.055 || progress >= 0.945) return 'bottomTip';
  if (progress < 0.1) return 'lowerLeft';
  if (progress < 0.27) return 'leftDense';
  if (progress < 0.4) return 'leftPeakApproach';
  if (progress < 0.5) return 'topLeftNotch';
  if (progress < 0.63) return 'topRightPeak';
  if (progress < 0.82) return 'rightDense';
  return 'lowerRight';
}

function segmentForProgress(progress) {
  return zoneSegments.find((segment) => progress >= segment.start && progress < segment.end) || zoneSegments[0];
}

function smoothstep(edge0, edge1, value) {
  const x = Math.min(Math.max((value - edge0) / (edge1 - edge0), 0), 1);
  return x * x * (3 - 2 * x);
}

function mix(a, b, amount) {
  return a + (b - a) * amount;
}

function laneWeightForZone(zone, laneIndex, progress) {
  const centerLane = laneIndex >= 4 && laneIndex <= 5;
  const midLane = laneIndex >= 3 && laneIndex <= 6;
  const bodyLane = laneIndex >= 2 && laneIndex <= 7;
  const thickLane = laneIndex >= 1 && laneIndex <= 8;

  if (zone === 'bottomPoint') return centerLane ? 0.66 : midLane ? 0.14 : 0;
  if (zone === 'bottomTip') return centerLane ? 0.88 : midLane ? 0.38 : 0.04;
  if (zone === 'lowerLeft') return centerLane ? 0.86 : midLane ? 0.24 : 0;
  if (zone === 'leftDense') return bodyLane ? 1 : thickLane ? 0.35 : 0.08;

  if (zone === 'leftPeakApproach') {
    const readable = smoothstep(0.32, 0.4, progress);
    const dense = bodyLane ? 1 : thickLane ? 0.26 : 0;
    const loose = midLane ? 0.78 : bodyLane ? 0.24 : 0;
    return mix(dense, loose, readable);
  }

  if (zone === 'topLeftNotch') return midLane ? 0.72 : bodyLane ? 0.18 : 0;

  if (zone === 'topRightPeak') {
    const denser = smoothstep(0.56, 0.63, progress);
    const loose = midLane ? 0.68 : bodyLane ? 0.16 : 0;
    const dense = bodyLane ? 0.94 : thickLane ? 0.28 : 0;
    return mix(loose, dense, denser);
  }

  if (zone === 'rightDense') return thickLane ? 0.94 : 0.16;
  if (zone === 'lowerRight') return midLane ? 0.86 : bodyLane ? 0.18 : 0;

  return bodyLane ? 0.8 : 0.1;
}

function drawWeight(point, laneIndex) {
  const segment = segmentForProgress(point.progress);
  const segmentIndex = zoneSegments.indexOf(segment);
  const previous = zoneSegments[(segmentIndex - 1 + zoneSegments.length) % zoneSegments.length];
  const next = zoneSegments[(segmentIndex + 1) % zoneSegments.length];
  const fadeWidth = 0.018;
  let weight = laneWeightForZone(segment.name, laneIndex, point.progress);
  const distanceFromStart = point.progress - segment.start;
  const distanceToEnd = segment.end - point.progress;

  if (distanceFromStart < fadeWidth) {
    const amount = smoothstep(0, fadeWidth, distanceFromStart);
    weight = mix(laneWeightForZone(previous.name, laneIndex, point.progress), weight, amount);
  }

  if (distanceToEnd < fadeWidth) {
    const amount = smoothstep(0, fadeWidth, distanceToEnd);
    weight = mix(laneWeightForZone(next.name, laneIndex, point.progress), weight, amount);
  }

  return Math.min(Math.max(weight, 0), 1);
}

function isReadableTopZone(point) {
  const zone = zoneForProgress(point.progress);
  return zone === 'topLeftNotch' || zone === 'topRightPeak';
}

function drawTextAt(point, depth = false, tidy = false) {
  const rotation = -Math.PI / 6;
  const zone = zoneForProgress(point.progress);
  const tip = zone === 'bottomPoint' || zone === 'bottomTip';
  const scale = zone === 'bottomPoint' ? 0.72 : zone === 'bottomTip' ? 0.84 : 1;

  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.transform(1, tip ? -0.018 : tidy ? -0.025 : -0.05, tip ? 0.006 : tidy ? 0.01 : 0.018, 1, 0, 0);
  if (depth) {
    ctx.translate(tip ? 0.55 : tidy ? 0.9 : 1.5, tip ? 0.35 : tidy ? 0.6 : 1);
  }
  ctx.fillText(phrase, 0, 0);
  ctx.restore();
}

function draw(time) {
  const seconds = time / 1000;
  const speed = Math.min(width, height) * 0.062;

  ctx.clearRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  paths.forEach((path, laneIndex) => {
    const fontSize = Math.max(12, Math.min(width, height) * 0.029 * path.size);
    const count = Math.floor(path.totalLength / path.gap);
    const flow = seconds * speed + path.shift;

    ctx.font = `400 ${fontSize}px Arial, "Segoe UI", sans-serif`;
    ctx.shadowColor = 'rgba(255, 105, 190, 0.42)';
    ctx.shadowBlur = 10;

    for (let i = 0; i < count; i += 1) {
      const distance = (i / count) * path.totalLength + flow;
      const point = pointAt(path, distance);
      const weight = drawWeight(point, laneIndex);
      if (weight > 0.03) {
        ctx.fillStyle = `rgba(140, 42, 104, ${path.alpha * 0.32 * weight})`;
        drawTextAt(point, true, isReadableTopZone(point));
      }
    }

    ctx.shadowColor = 'rgba(255, 165, 220, 0.58)';
    ctx.shadowBlur = 6;

    for (let i = 0; i < count; i += 1) {
      const distance = (i / count) * path.totalLength + flow;
      const point = pointAt(path, distance);
      const weight = drawWeight(point, laneIndex);
      if (weight > 0.03) {
        ctx.fillStyle = `rgba(255, 178, 220, ${path.alpha * weight})`;
        drawTextAt(point, false, isReadableTopZone(point));
      }
    }

    if (laneIndex === 4 || laneIndex === 5) {
      ctx.shadowColor = 'rgba(255, 235, 248, 0.58)';
      ctx.shadowBlur = 2;
      ctx.fillStyle = 'rgba(255, 226, 244, 0.42)';
      for (let i = 0; i < count; i += 6) {
        const distance = (i / count) * path.totalLength + flow;
        const point = pointAt(path, distance);
        const zone = zoneForProgress(point.progress);
        const weight = drawWeight(point, laneIndex);
        if (weight > 0.45 && zone !== 'topLeftNotch' && zone !== 'topRightPeak' && zone !== 'lowerLeft' && zone !== 'bottomTip' && zone !== 'bottomPoint') {
          drawTextAt(point, false, false);
        }
      }
    }
  });

  requestAnimationFrame(draw);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
requestAnimationFrame(draw);
