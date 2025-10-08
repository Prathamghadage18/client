// src/utils/layout.js
// Reusable layout helpers used across Sidebar, TreeCanvas, etc.

/* -------------------------
   Basic subtree size computation (generic)
   ------------------------- */
export function computeSubtreeSizes(roots, expandedSet) {
  const sizes = {};
  const dfs = (node) => {
    if (!node) return 1;
    const hasChildren = node.children && Object.keys(node.children).length > 0;
    if (!hasChildren || !expandedSet.has(node.id)) {
      sizes[node.id] = 1;
      return 1;
    }
    let sum = 0;
    for (const child of Object.values(node.children)) {
      sum += dfs(child);
    }
    sizes[node.id] = Math.max(1, sum);
    return sizes[node.id];
  };

  for (const r of Object.values(roots || {})) dfs(r);
  return sizes;
}

/* -------------------------
   Basic layout by sizes (keeps original contract)
   ------------------------- */
export function layoutTreeBySizes(roots, sizes, opts = {}) {
  const NODE_HEIGHT = opts.NODE_HEIGHT || 160;
  const V_GAP = opts.V_GAP || 28;
  const X_SPACING = opts.X_SPACING || 220;
  const LEFT_MARGIN = opts.LEFT_MARGIN || 60;
  const RIGHT_PADDING = opts.RIGHT_PADDING || 160;

  const copy = JSON.parse(JSON.stringify(roots));

  const unit = NODE_HEIGHT + V_GAP;
  const rootHeights = {};
  for (const r of Object.values(copy)) {
    const sz = sizes[r.id] || 1;
    const h = Math.max(600, sz * unit);
    rootHeights[r.id] = h;
  }

  let currentY = 0;
  let maxX = 0;

  const layoutNode = (node, depth, yStart, nodeTotalHeight) => {
    node.x = LEFT_MARGIN + depth * X_SPACING;

    const id = node.id;
    const nodeSize = sizes[id] || 1;

    const hasChildren = node.children && Object.keys(node.children).length > 0;
    if (
      !hasChildren ||
      nodeTotalHeight <= 0 ||
      nodeSize === 1 ||
      !node.children
    ) {
      node.y = yStart + nodeTotalHeight / 2;
      maxX = Math.max(maxX, node.x);
      return [node.y];
    }

    const children = Object.values(node.children);
    const totalChildSize = children.reduce((s, c) => s + (sizes[c.id] || 1), 0);
    let childYs = [];
    let cursor = yStart;
    for (const child of children) {
      const childSize = sizes[child.id] || 1;
      const childHeight = (nodeTotalHeight * childSize) / totalChildSize;
      const ys = layoutNode(child, depth + 1, cursor, childHeight) || [];
      childYs = childYs.concat(ys);
      cursor += childHeight;
    }
    node.y = childYs.reduce((a, b) => a + b, 0) / childYs.length;
    maxX = Math.max(maxX, node.x);
    return [node.y];
  };

  for (const r of Object.values(copy)) {
    const rootHeight = rootHeights[r.id];
    layoutNode(r, 0, currentY, rootHeight);
    currentY += rootHeight;
  }

  const requiredWidth = maxX + 200 + RIGHT_PADDING;
  const requiredHeight = currentY + V_GAP;

  return { tree: copy, width: requiredWidth, height: requiredHeight };
}

/* -------------------------
   Find path to a node (array of nodes from root..target)
   ------------------------- */
export function findPathToNode(roots, targetId) {
  for (const root of Object.values(roots || {})) {
    const r = dfs(root, targetId);
    if (r) return r;
  }
  return [];
}
function dfs(node, target) {
  if (!node) return null;
  if (node.id === target) return [node];
  if (!node.children) return null;
  for (const child of Object.values(node.children)) {
    const res = dfs(child, target);
    if (res) return [node, ...res];
  }
  return null;
}

/* -------------------------
   Count sensors (robust to various keys)
   ------------------------- */
export function countSensors(roots) {
  let total = 0,
    online = 0,
    warning = 0,
    offline = 0;

  const recurse = (n) => {
    if (!n) return;
    // determine "is sensor" by type string (case-insensitive)
    const t = (n.type || "").toString().toLowerCase();
    const isSensor = t === "sensor" || t.endsWith("sensor");
    // Some backends might mark sensors with itemType etc. fallback: check presence of `status` or `value` with no children
    const maybeSensor = !n.children && (n.status || n.value);
    if (isSensor || maybeSensor) {
      total++;
      const status = (n.status || n.status_code || "").toString().toLowerCase();
      if (status === "online" || status === "ok" || status === "0") online++;
      else if (status === "warning" || status === "warn") warning++;
      else offline++;
    }
    if (n.children) for (const c of Object.values(n.children)) recurse(c);
  };

  for (const r of Object.values(roots || {})) recurse(r);
  return { total, online, warning, offline };
}

/* -------------------------
   Build visible levels (used by Sidebar)
   ------------------------- */
export function buildVisibleLevels(roots, expandedSet, search = "") {
  const levels = [];

  const shouldShow = (node) => {
    if (!search) return true;
    const sq = String(search).toLowerCase();
    if (
      (node.name && node.name.toLowerCase().includes(sq)) ||
      (node.description && node.description.toLowerCase().includes(sq)) ||
      (node.value && node.value.toString().toLowerCase().includes(sq))
    )
      return true;
    if (node.children) {
      return Object.values(node.children).some((child) => shouldShow(child));
    }
    return false;
  };

  const recurse = (node, level = 0, parentExpanded = true) => {
    if (!shouldShow(node)) return;
    levels[level] = levels[level] || [];
    if (level === 0 || parentExpanded) levels[level].push(node);

    if (node.children && expandedSet.has(node.id)) {
      for (const child of Object.values(node.children)) {
        recurse(child, level + 1, expandedSet.has(node.id));
      }
    } else {
      if (node.children) {
        for (const child of Object.values(node.children)) {
          recurse(child, level + 1, false);
        }
      }
    }
  };

  for (const r of Object.values(roots || {})) recurse(r, 0, true);

  return levels.filter((l) => l && l.length > 0);
}

/* -------------------------
   Find node by id (reference, not deep copy)
   ------------------------- */
export function findNodeById(roots, targetId) {
  const dfsFind = (node) => {
    if (!node) return null;
    if (node.id === targetId) return node;
    if (!node.children) return null;
    for (const child of Object.values(node.children)) {
      const r = dfsFind(child);
      if (r) return r;
    }
    return null;
  };

  for (const root of Object.values(roots || {})) {
    const r = dfsFind(root);
    if (r) return r;
  }
  return null;
}

/* -------------------------
   Collapse children recursively (mutates Set in place)
   ------------------------- */
export function collapseChildrenRecursivelyInData(
  roots,
  nodeId,
  expandedSetInPlace
) {
  const node = findNodeById(roots, nodeId);
  if (!node || !node.children) return expandedSetInPlace;

  for (const child of Object.values(node.children)) {
    expandedSetInPlace.delete(child.id);
    collapseChildrenRecursivelyInData(roots, child.id, expandedSetInPlace);
  }
  return expandedSetInPlace;
}



/* -------------------------
   Optional: layoutTreeWithCompression (keeps older enhanced layout)
   ------------------------- */
export function layoutTreeWithCompression(
  roots,
  sizes,
  expandedSet,
  opts = {}
) {
  const {
    NODE_HEIGHT = 160,
    V_GAP = 28,
    X_SPACING = 220,
    LEFT_MARGIN = 60,
    RIGHT_PADDING = 160,
    NINTH_LEVEL_SPACING = 320,
    COMPRESSION_FACTOR = 0.7,
  } = opts;

  const copy = JSON.parse(JSON.stringify(roots));
  let maxX = 0;
  let currentY = 0;

  const layoutNode = (
    node,
    depth,
    yStart,
    allocatedHeight,
    parentX = LEFT_MARGIN
  ) => {
    const compression = Math.max(0.3, 1 - depth * 0.05 * COMPRESSION_FACTOR);
    const effectiveSpacing =
      depth >= 8 ? NINTH_LEVEL_SPACING : X_SPACING * compression;

    node.x = parentX + effectiveSpacing;
    node.depth = depth;

    const hasChildren = node.children && Object.keys(node.children).length > 0;
    const isExpanded = expandedSet.has(node.id);

    if (!hasChildren || !isExpanded) {
      node.y = yStart + allocatedHeight / 2;
      maxX = Math.max(maxX, node.x);
      return [node.y];
    }

    const children = Object.values(node.children);
    const totalChildSize = children.reduce(
      (sum, child) => sum + (sizes[child.id] || 1),
      0
    );

    let childYs = [];
    let cursor = yStart;

    for (const child of children) {
      const childSize = sizes[child.id] || 1;
      const childHeight = (allocatedHeight * childSize) / totalChildSize;

      const childY = layoutNode(child, depth + 1, cursor, childHeight, node.x);
      childYs = childYs.concat(childY);
      cursor += childHeight;
    }

    node.y =
      childYs.length > 0
        ? childYs.reduce((a, b) => a + b, 0) / childYs.length
        : yStart + allocatedHeight / 2;
    maxX = Math.max(maxX, node.x);
    return [node.y];
  };

  const rootHeights = {};

  for (const root of Object.values(copy)) {
    const rootSize = sizes[root.id] || 1;
    const compression = Math.max(
      0.4,
      1 - (root.depth || 0) * 0.03 * COMPRESSION_FACTOR
    );
    const rootHeight = Math.max(
      400,
      rootSize * (NODE_HEIGHT + V_GAP) * compression
    );
    rootHeights[root.id] = rootHeight;
  }

  for (const root of Object.values(copy)) {
    layoutNode(root, 0, currentY, rootHeights[root.id]);
    currentY += rootHeights[root.id];
  }

  const requiredWidth = maxX + 300 + RIGHT_PADDING;
  const requiredHeight = Math.max(600, currentY + V_GAP);

  return { tree: copy, width: requiredWidth, height: requiredHeight };
}
