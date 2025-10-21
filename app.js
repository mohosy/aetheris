const canvas = document.getElementById("graph");
const ctx = canvas.getContext("2d");

const nodeCountInput = document.getElementById("nodeCount");
const nodeCountLabel = document.getElementById("nodeCountLabel");
const sourceSelect = document.getElementById("source");
const targetSelect = document.getElementById("target");
const statusEl = document.getElementById("status");

const state = {
  nodes: [],
  edges: [],
  path: [],
  packets: [],
  animating: false,
};

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function edgeKey(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function createGraph() {
  const count = Number(nodeCountInput.value);
  nodeCountLabel.textContent = String(count);
  state.nodes = Array.from({ length: count }, (_, i) => ({
    id: i,
    x: rand(70, canvas.width - 70),
    y: rand(70, canvas.height - 70),
  }));

  const edgeMap = new Map();

  state.nodes.forEach((node) => {
    const neighbors = state.nodes
      .filter((n) => n.id !== node.id)
      .map((n) => ({ id: n.id, d: distance(node, n) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3 + Math.floor(Math.random() * 3));

    neighbors.forEach(({ id, d }) => {
      if (Math.random() < 0.86) {
        edgeMap.set(edgeKey(node.id, id), {
          a: node.id,
          b: id,
          w: Math.max(1, Math.round(d / 12)),
        });
      }
    });
  });

  state.edges = [...edgeMap.values()];
  state.path = [];
  state.packets = [];
  state.animating = false;

  fillSelectors();
  draw();
  statusEl.textContent = `Graph generated: ${state.nodes.length} nodes, ${state.edges.length} links.`;
}

function fillSelectors() {
  sourceSelect.innerHTML = "";
  targetSelect.innerHTML = "";

  state.nodes.forEach((node) => {
    const sOpt = document.createElement("option");
    sOpt.value = node.id;
    sOpt.textContent = `Node ${node.id}`;
    sourceSelect.appendChild(sOpt);

    const tOpt = document.createElement("option");
    tOpt.value = node.id;
    tOpt.textContent = `Node ${node.id}`;
    targetSelect.appendChild(tOpt);
  });

  sourceSelect.value = 0;
  targetSelect.value = Math.max(1, state.nodes.length - 1);
}

function buildAdjacency() {
  const adj = Array.from({ length: state.nodes.length }, () => []);
  state.edges.forEach((e) => {
    adj[e.a].push({ to: e.b, w: e.w });
    adj[e.b].push({ to: e.a, w: e.w });
  });
  return adj;
}

function findPath(start, end) {
  const n = state.nodes.length;
  const dist = Array(n).fill(Infinity);
  const prev = Array(n).fill(-1);
  const used = Array(n).fill(false);
  const adj = buildAdjacency();

  dist[start] = 0;

  for (let i = 0; i < n; i++) {
    let v = -1;
    for (let j = 0; j < n; j++) {
      if (!used[j] && (v === -1 || dist[j] < dist[v])) v = j;
    }

    if (v === -1 || dist[v] === Infinity) break;
    used[v] = true;

    for (const edge of adj[v]) {
      const nd = dist[v] + edge.w;
      if (nd < dist[edge.to]) {
        dist[edge.to] = nd;
        prev[edge.to] = v;
      }
    }
  }

  if (dist[end] === Infinity) return { route: [], cost: Infinity };

  const route = [];
  for (let at = end; at !== -1; at = prev[at]) route.push(at);
  route.reverse();
  return { route, cost: dist[end] };
}

function routeEdgesSet(path) {
  const set = new Set();
  for (let i = 0; i < path.length - 1; i++) {
    set.add(edgeKey(path[i], path[i + 1]));
  }
  return set;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const routeSet = routeEdgesSet(state.path);

  state.edges.forEach((e) => {
    const a = state.nodes[e.a];
    const b = state.nodes[e.b];
    const onRoute = routeSet.has(edgeKey(e.a, e.b));

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineWidth = onRoute ? 4 : 1.5;
    ctx.strokeStyle = onRoute ? "#ffca57" : "#355b79";
    ctx.stroke();

    if (!onRoute && Math.random() < 0.015) {
      ctx.fillStyle = "#7a9db8";
      ctx.font = "11px monospace";
      ctx.fillText(String(e.w), (a.x + b.x) / 2 + 3, (a.y + b.y) / 2 - 2);
    }
  });

  state.nodes.forEach((node) => {
    const active = state.path.includes(node.id);
    ctx.beginPath();
    ctx.arc(node.x, node.y, active ? 9 : 7, 0, Math.PI * 2);
    ctx.fillStyle = active ? "#ffca57" : "#7af7ff";
    ctx.fill();

    ctx.fillStyle = "#031826";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(node.id), node.x, node.y);
  });

  state.packets.forEach((pkt) => {
    const from = state.nodes[pkt.route[pkt.segment]];
    const to = state.nodes[pkt.route[pkt.segment + 1]];
    if (!from || !to) return;

    const x = from.x + (to.x - from.x) * pkt.t;
    const y = from.y + (to.y - from.y) * pkt.t;

    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ff6b6b";
    ctx.fill();
  });
}

function tickPackets() {
  if (!state.animating) return;

  let active = false;
  state.packets.forEach((pkt) => {
    if (pkt.segment >= pkt.route.length - 1) return;

    pkt.t += pkt.speed;
    if (pkt.t >= 1) {
      pkt.t = 0;
      pkt.segment += 1;
    }

    if (pkt.segment < pkt.route.length - 1) active = true;
  });

  draw();

  if (active) {
    requestAnimationFrame(tickPackets);
  } else {
    state.animating = false;
    statusEl.textContent = "Packets delivered across the selected shortest path.";
  }
}

document.getElementById("regen").addEventListener("click", createGraph);

document.getElementById("route").addEventListener("click", () => {
  const start = Number(sourceSelect.value);
  const end = Number(targetSelect.value);

  if (start === end) {
    statusEl.textContent = "Source and target must be different.";
    return;
  }

  const result = findPath(start, end);
  state.path = result.route;
  state.packets = [];
  state.animating = false;
  draw();

  if (!state.path.length) {
    statusEl.textContent = "No route found. Regenerate and try again.";
    return;
  }

  statusEl.textContent = `Best route: ${result.route.join(" -> ")} | cost=${result.cost}`;
});

document.getElementById("packets").addEventListener("click", () => {
  if (state.path.length < 2) {
    statusEl.textContent = "Find a route first.";
    return;
  }

  state.packets = Array.from({ length: 12 }, (_, i) => ({
    route: state.path.slice(),
    segment: 0,
    t: -(i * 0.12),
    speed: 0.014 + Math.random() * 0.01,
  }));

  state.animating = true;
  statusEl.textContent = "Streaming packets on the selected route...";
  requestAnimationFrame(tickPackets);
});

nodeCountInput.addEventListener("input", () => {
  nodeCountLabel.textContent = nodeCountInput.value;
});

createGraph();
