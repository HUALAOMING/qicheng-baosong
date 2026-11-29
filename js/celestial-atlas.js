// One projected chart underlies the daylight orbits and the night galaxy.
// The chart's coordinates are illustrative, in units of its drawing plane.
const celestialPlane = { width: 1840, height: 1240, x: 920, y: 620 };
const celestialTau = 2 * Math.PI;
const celestialOrbits = [
  { radius: 79, squash: .77, tilt: -.37 },
  { radius: 146, squash: .73, tilt: -.37 },
  { radius: 240, squash: .68, tilt: -.37 },
  { radius: 345, squash: .62, tilt: -.37 },
  { radius: 487, squash: .56, tilt: -.37 },
  { radius: 625, squash: .55, tilt: -.37 },
  { radius: 790, squash: .54, tilt: -.37 },
  { radius: 917, squash: .51, tilt: -.37 },
  { radius: 688, squash: .31, tilt: .35 },
  { radius: 768, squash: .34, tilt: -1.06 }
];

function projectCelestial(radius, angle, squash, tilt) {
  const x = radius * Math.cos(angle);
  const y = radius * Math.sin(angle) * squash;
  return [
    celestialPlane.x + x * Math.cos(tilt) - y * Math.sin(tilt),
    celestialPlane.y + x * Math.sin(tilt) + y * Math.cos(tilt)
  ];
}

function celestialPoint(orbit, angle, offset = 0) {
  return projectCelestial(orbit.radius + offset, angle, orbit.squash, orbit.tilt);
}

function celestialLine([x1, y1], [x2, y2]) {
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function celestialArc(orbit, start, end) {
  const [x1, y1] = celestialPoint(orbit, start);
  const [x2, y2] = celestialPoint(orbit, end);
  const large = end - start > Math.PI ? 1 : 0;
  return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${orbit.radius} ${orbit.radius * orbit.squash} ${orbit.tilt * 180 / Math.PI} ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

const celestialBodies = [
  [0,.62,2.3], [0,3.73,2.1], [1,1.82,2.8], [1,4.62,2.2],
  [2,.29,3.6], [2,2.91,2.1], [2,4.93,2.6],
  [3,1.45,2.4], [3,4.1,3.4],
  [4,2.32,4.4,true,'δ +36°',-1], [4,5.04,2.5], [4,.32,2.2],
  [5,.75,3.2,false,'α 06h',1], [5,2.67,2.6], [5,5.42,2.4],
  [6,1.39,4.1,true], [6,3.48,3,false,'α 18h',-1], [6,5.61,2.5],
  [7,1.07,2.5], [7,3.67,2.8], [7,5.44,2.1],
  [8,2.54,3.8], [9,3.56,4,true], [9,5.83,2.8]
];
const celestialPeriods = [86,111,145,188,227,267,313,361,296,341];

function celestialBodyFrame(index, seconds) {
  const [ring, phase] = celestialBodies[index];
  const angle = phase + seconds * celestialTau / celestialPeriods[ring];
  const [x,y] = celestialPoint(celestialOrbits[ring], angle);
  const depth = (Math.sin(angle) + 1) / 2;
  const shimmer = index % 5 === 0 ? .035 * Math.sin(seconds * 1.15 + index) : 0;
  return {x,y,scale:.83 + .28 * depth,opacity:.68 + .29 * depth + shimmer};
}

function paintCelestialBodies(nodes, seconds) {
  nodes.forEach(([node,sphere],index)=>{
    const frame = celestialBodyFrame(index, seconds);
    node.setAttribute('transform', `translate(${frame.x.toFixed(2)} ${frame.y.toFixed(2)})`);
    sphere.setAttribute('transform', `scale(${frame.scale.toFixed(3)})`);
    node.setAttribute('opacity', frame.opacity.toFixed(3));
  });
}

function buildCelestialChart() {
  const { width, height, x, y } = celestialPlane;
  const rings = celestialOrbits.map((orbit, index) => {
    const { radius, squash, tilt } = orbit;
    const style = index >= 8 ? 'secondary' : [1, 4, 6].includes(index) ? 'primary' : '';
    return `<ellipse class="${style}" cx="${x}" cy="${y}" rx="${radius}" ry="${radius * squash}" transform="rotate(${tilt * 180 / Math.PI} ${x} ${y})"/>`;
  }).join('');
  const tickRings = [[2, 48], [4, 96], [6, 120]];
  const majorTicks = [], minorTicks = [];
  for (const [index, count] of tickRings) {
    const orbit = celestialOrbits[index];
    for (let i = 0; i < count; i++) {
      const angle = i * celestialTau / count;
      const major = i % 6 === 0;
      const target = major ? majorTicks : minorTicks;
      target.push(celestialLine(celestialPoint(orbit, angle, -1), celestialPoint(orbit, angle, major ? 13 : 6)));
    }
  }
  const nodes = celestialBodies.map(([ring,,size,gold,label,side]) => {
    const caption = label ? `<path class="celestial-guide" d="M${size + 4} ${side < 0 ? 3 : -3} l16 ${side * 12} h12" transform="scale(${side} 1)"/><text x="${side * 42}" y="${side * 15}" text-anchor="${side < 0 ? 'end' : 'start'}">${label}</text>` : '';
    return `<g class="celestial-node${gold ? ' gold' : ''}" data-orbit="${ring}">${caption}<g class="celestial-sphere"><circle r="${size + 3.9}" class="celestial-halo"/><circle r="${size}"/></g></g>`;
  }).join('');
  const axes = [
    celestialLine([x - 855, y], [x + 855, y]),
    celestialLine([x, y - 550], [x, y + 550]),
    celestialLine(celestialPoint(celestialOrbits[7], Math.PI), celestialPoint(celestialOrbits[7], 0))
  ].join('');
  return `<svg class="celestial-chart" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">
    <g class="celestial-orbits">${rings}</g>
    <path class="celestial-guide" d="${axes}"/>
    <path class="celestial-ticks" d="${minorTicks.join('')}"/>
    <path class="celestial-ticks major" d="${majorTicks.join('')}"/>
    <path class="celestial-orbit-trace" d="${celestialArc(celestialOrbits[2], 4.08, 4.74)}${celestialArc(celestialOrbits[4], 1.67, 2.33)}${celestialArc(celestialOrbits[6], 1.39, 1.95)}"/>
    <g class="celestial-bodies">${nodes}</g>
    <g class="celestial-origin" transform="translate(${x} ${y})">
      <circle r="24"/><circle r="11"/>
      <path d="M-32 0h17M15 0h17M0-32v17M0 15v17"/>
      <circle r="3" class="celestial-origin-point"/>
    </g>
  </svg>`;
}

function celestialRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function celestialGlow(color) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  const pen = sprite.getContext('2d');
  const gradient = pen.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, `rgba(${color}, 1)`);
  gradient.addColorStop(.27, `rgba(${color}, .48)`);
  gradient.addColorStop(.63, `rgba(${color}, .10)`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  pen.fillStyle = gradient;
  pen.fillRect(0, 0, 96, 96);
  return sprite;
}

function drawCelestialGalaxy(canvas) {
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const { width, height, x, y } = celestialPlane;
  const random = celestialRandom(340200217);
  const scatter = () => random() + random() + random() - 1.5;
  const smallDevice = matchMedia('(pointer: coarse)').matches ||
    (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
  const scale = smallDevice ? .58 : .88;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  pen.scale(canvas.width / width, canvas.height / height);
  const blue = celestialGlow('83, 114, 194');
  const silver = celestialGlow('159, 177, 226');
  const violet = celestialGlow('118, 86, 162');
  const ice = celestialGlow('183, 199, 229');
  const dust = celestialGlow('18, 21, 45');
  const drawGlow = (sprite, x, y, rx, ry, opacity) => {
    pen.globalAlpha = opacity;
    pen.drawImage(sprite, x - rx, y - ry, rx * 2, ry * 2);
  };
  const arms = [
    { phase: .08, length: 820, tint: blue, weight: 1 },
    { phase: 2.35, length: 760, tint: silver, weight: .84 },
    { phase: 4.55, length: 740, tint: violet, weight: .85 }
  ];
  const disc = celestialOrbits[6];
  const spiralPoint = (arm, progress, spread = 0) => {
    const radius = 20 + arm.length * progress + spread;
    const angle = arm.phase + 4.55 * Math.log(1 + 4 * progress) + spread * .0018;
    return projectCelestial(radius, angle, disc.squash, disc.tilt);
  };
  pen.globalCompositeOperation = 'screen';
  pen.save();
  pen.translate(x,y);
  pen.rotate(disc.tilt);
  drawGlow(violet, 0, 0, 870, 390, .18);
  drawGlow(blue, -30, 16, 684, 325, .28);
  pen.restore();
  for (const arm of arms) {
    const cloudCount = smallDevice ? 460 : 700;
    for (let i = 0; i < cloudCount; i++) {
      const t = .025 + random() * .975;
      const [px, py] = spiralPoint(arm, t, scatter() * (21 + 108 * t));
      const size = 22 + random() * (84 + t * 48);
      drawGlow(arm.tint, px, py, size, size * .79, arm.weight * (.006 + .115 * (1 - t)));
    }
  }
  pen.globalCompositeOperation = 'source-over';
  for (const arm of arms) {
    for (let i = 0; i < 100; i++) {
      const t = .12 + random() * .78;
      const [px, py] = spiralPoint(arm, t, 10 + t * 52 + scatter() * 22);
      const size = 17 + random() * 54;
      drawGlow(dust, px, py, size, size * .67, .14 * (1 - t));
    }
  }
  pen.globalCompositeOperation = 'screen';
  for (const arm of arms) {
    const starCount = smallDevice ? 530 : 850;
    for (let i = 0; i < starCount; i++) {
      const t = random();
      const [px, py] = spiralPoint(arm, t, scatter() * (12 + 98 * t));
      const size = .24 + Math.pow(random(), 4) * 1.95;
      pen.globalAlpha = arm.weight * (.10 + .49 * random()) * (1 - .77 * t);
      pen.fillStyle = i % 7 === 0 ? '#d8c6da' : '#b7c7ed';
      pen.fillRect(px, py, size, size);
    }
  }
  pen.save();
  pen.translate(x,y);
  pen.rotate(disc.tilt);
  drawGlow(violet, 0, 0, 195, 105, .55);
  drawGlow(silver, 0, 0, 104, 65, .54);
  drawGlow(ice, 0, 0, 46, 27, .56);
  drawGlow(ice, 0, 0, 28, 15, .46);
  pen.restore();
  for (let i = 0; i < 142; i++) {
    const px = random() * width, py = random() * height;
    const alpha = .11 + random() * .31;
    pen.globalAlpha = alpha;
    pen.fillStyle = i % 9 === 0 ? '#e8cdb2' : '#b3c4e4';
    pen.beginPath();
    pen.arc(px, py, .33 + Math.pow(random(), 3) * 1.13, 0, celestialTau);
    pen.fill();
  }
}

function createCelestialArtwork() {
  const art = document.createElement('div');
  art.className = 'celestial-artwork';
  art.setAttribute('aria-hidden','true');
  const scene = document.createElement('div');
  scene.className = 'celestial-scene';
  scene.innerHTML = buildCelestialChart();
  art.append(scene);
  const bodies = [...scene.querySelectorAll('.celestial-node')].map(node=>[node,node.querySelector('.celestial-sphere')]);
  let galaxy;
  return {
    element:art,
    paint:seconds=>paintCelestialBodies(bodies,seconds),
    showGalaxy() {
      if (galaxy) return;
      galaxy = document.createElement('canvas');
      galaxy.className = 'celestial-galaxy';
      drawCelestialGalaxy(galaxy);
      scene.prepend(galaxy);
    }
  };
}

export { createCelestialArtwork, celestialBodyFrame };
