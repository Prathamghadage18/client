import React, { useEffect, useRef, useState } from "react";
import TreeNode from "./TreeNode";
import { findPathToNode } from "../utils/layout";

const NODE_HEIGHT = 160;
const V_GAP = 15;
const X_SPACING = 220;
const LEFT_MARGIN = 60;
const RIGHT_PADDING = 160;

// Enhanced constants for 9th level nodes
const NINTH_LEVEL_NODE_HEIGHT = "fit"; // 2/3 of original
const NINTH_LEVEL_NODE_WIDTH = "fit"; // 3x width
const NINTH_LEVEL_X_SPACING = 320; // Increased spacing to prevent overlap
const NINTH_LEVEL_V_GAP = 15; // Reduced vertical gap for compression

export default function TreeCanvas({
  data,
  expandedSet,
  setExpandedSet,
  activeExpandedNode,
  setActiveExpandedNode,
  specialParents,
  search,
  spreadNodeId,
  setSpreadNodeId,
  layoutMode = "horizontal",
  setLayoutMode,
}) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const treeContainerRef = useRef(null);

  const [treeLayout, setTreeLayout] = useState({});
  const [contentSize, setContentSize] = useState({ width: 1000, height: 800 });
  const [paths, setPaths] = useState([]);
  // Keep track of previously-expanded descendants per node so re-expanding restores them
  const prevExpandedByNodeRef = useRef(new Map());

  // Derived size for rendering depending on layout mode
  const renderedSize =
    layoutMode === "vertical"
      ? { width: contentSize.height, height: contentSize.width }
      : contentSize;

  // Helper to find node by id in original data
  const findNodeById = (dataObj, nodeId) => {
    const dfs = (node) => {
      if (!node) return null;
      if (node.id === nodeId) return node;
      if (node.children) {
        for (const c of Object.values(node.children)) {
          const res = dfs(c);
          if (res) return res;
        }
      }
      return null;
    };
    for (const root of Object.values(dataObj)) {
      const r = dfs(root);
      if (r) return r;
    }
    return null;
  };

  // Enhanced layout computation with depth-aware spacing
  const computeEnhancedLayout = (roots, expandedSet, spreadNodeId) => {
    const rootsToLayout = spreadNodeId
      ? { [spreadNodeId]: findNodeById(roots, spreadNodeId) }
      : roots;

    // First compute sizes with depth information
    const sizesWithDepth = computeSubtreeSizesWithDepth(
      rootsToLayout,
      expandedSet
    );
    // pass activeExpandedNode so layout can treat children of the active node as "special" (9th-level like)
    const { tree, width, height } = layoutTreeWithDepthAwareSpacing(
      rootsToLayout,
      sizesWithDepth,
      expandedSet,
      { activeExpandedNode, specialParents }
    );

    return { tree, width, height };
  };

  // Compute subtree sizes with depth tracking
  const computeSubtreeSizesWithDepth = (roots, expandedSet, depth = 0) => {
    const sizes = {};

    const dfs = (node, currentDepth) => {
      if (!node) return 1;

      node.depth = currentDepth; // Store depth for layout calculations
      const hasChildren =
        node.children && Object.keys(node.children).length > 0;

      if (!hasChildren || !expandedSet.has(node.id)) {
        sizes[node.id] = { size: 1, depth: currentDepth };
        return 1;
      }

      let sum = 0;
      for (const child of Object.values(node.children)) {
        sum += dfs(child, currentDepth + 1);
      }
      sizes[node.id] = { size: Math.max(1, sum), depth: currentDepth };
      return sizes[node.id].size;
    };

    for (const r of Object.values(roots)) {
      dfs(r, depth);
    }
    return sizes;
  };

  // Enhanced layout with depth-aware spacing
  const layoutTreeWithDepthAwareSpacing = (
    roots,
    sizesWithDepth,
    expandedSet,
    opts = {}
  ) => {
    const NODE_HEIGHT_CONFIG = opts.NODE_HEIGHT || NODE_HEIGHT;
    const V_GAP_CONFIG = opts.V_GAP || V_GAP;
    const X_SPACING_CONFIG = opts.X_SPACING || X_SPACING;
    const LEFT_MARGIN_CONFIG = opts.LEFT_MARGIN || LEFT_MARGIN;
    const RIGHT_PADDING_CONFIG = opts.RIGHT_PADDING || RIGHT_PADDING;
    const ACTIVE_EXPANDED = opts.activeExpandedNode || null;
    const SPECIAL_PARENTS = opts.specialParents || new Set();

    const copy = JSON.parse(JSON.stringify(roots));
    let maxX = 0;
    let currentY = 0;

    const layoutNode = (
      node,
      depth,
      yStart,
      nodeTotalHeight,
      parentX = LEFT_MARGIN_CONFIG,
      parentIsActive = false
    ) => {
      // mark whether this node's parent is the active expanded node OR part of specialParents
      node.parentActive =
        parentIsActive || (node.parentId && SPECIAL_PARENTS.has(node.parentId));
      // Determine spacing based on depth
      // treat a node as "special" (ninth-level-like) when it's depth>=8 OR its parent is the active expanded node
      const isNinthLevelOrDeeper = depth >= 8 || parentIsActive === true;
      const effectiveXSpacing = isNinthLevelOrDeeper
        ? NINTH_LEVEL_X_SPACING
        : X_SPACING_CONFIG;

      // Calculate X position with depth-aware spacing
      node.x = parentX + (depth > 0 ? effectiveXSpacing : 0);

      //const nodeInfo = sizesWithDepth[node.id] || { size: 1, depth };

      const hasChildren =
        node.children && Object.keys(node.children).length > 0;
      const isExpanded = expandedSet.has(node.id);

      if (!hasChildren || !isExpanded || nodeTotalHeight <= 0) {
        // Leaf node or collapsed
        node.y = yStart + nodeTotalHeight / 2;
        maxX = Math.max(maxX, node.x);
        return [node.y];
      }

      const children = Object.values(node.children);
      const totalChildSize = children.reduce(
        (s, c) => s + (sizesWithDepth[c.id] || { size: 1 }).size,
        0
      );

      let childYs = [];
      let cursor = yStart;

      for (const child of children) {
        // set parentId so children can know their parent for specialParents checks
        child.parentId = node.id;
        const childSize = (sizesWithDepth[child.id] || { size: 1 }).size;
        const childHeight = (nodeTotalHeight * childSize) / totalChildSize;

        // Child's parentIsActive is true when this node is the activeExpandedNode OR when this node is in specialParents
        const childParentIsActive =
          (ACTIVE_EXPANDED && node.id === ACTIVE_EXPANDED) ||
          SPECIAL_PARENTS.has(node.id);

        // Recursive layout with increased compression for deeper levels or when parent is active
        const childLayout = layoutNode(
          child,
          depth + 1,
          cursor,
          childHeight,
          node.x,
          childParentIsActive
        );
        childYs = childYs.concat(childLayout);
        cursor += childHeight;
      }

      // Center parent above children with depth-aware positioning
      if (childYs.length > 0) {
        node.y = childYs.reduce((a, b) => a + b, 0) / childYs.length;
      } else {
        node.y = yStart + nodeTotalHeight / 2;
      }

      maxX = Math.max(maxX, node.x);
      return [node.y];
    };

    // Calculate total height with compression for deeper levels
    const baseUnit = NODE_HEIGHT_CONFIG + V_GAP_CONFIG;
    let totalHeight = 0;
    const rootHeights = {};

    for (const r of Object.values(copy)) {
      const sz = (sizesWithDepth[r.id] || { size: 1 }).size;
      // Apply compression: reduce height allocation for deeper trees
      const compressionFactor = Math.max(0.3, 1 - (r.depth || 0) * 0.05);
      const h = Math.max(400, sz * baseUnit * compressionFactor);
      rootHeights[r.id] = h;
      totalHeight += h;
    }

    // Layout each root with compressed spacing
    for (const r of Object.values(copy)) {
      const rootHeight = rootHeights[r.id];
      // root has no parent, so parentIsActive=false
      layoutNode(r, 0, currentY, rootHeight, LEFT_MARGIN_CONFIG, false);
      currentY += rootHeight;
    }

    const requiredWidth = maxX + 300 + RIGHT_PADDING_CONFIG;
    const requiredHeight = Math.max(600, currentY + V_GAP_CONFIG);

    return { tree: copy, width: requiredWidth, height: requiredHeight };
  };

  // compute layout when data/expanded/spread changes
  useEffect(() => {
    const rootsToLayout = spreadNodeId
      ? { [spreadNodeId]: findNodeById(data, spreadNodeId) }
      : data;

    const { tree, width, height } = computeEnhancedLayout(
      rootsToLayout,
      expandedSet,
      spreadNodeId
    );
    setTreeLayout(tree);
    setContentSize({ width, height });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, expandedSet, spreadNodeId]);

  // Enhanced collapse helper with depth tracking (correctly uses child.id)
  const collapseChildrenRecursively = (nodeId, setObjs) => {
    const node = findNodeById(data, nodeId);
    if (!node || !node.children) return setObjs;
    for (const child of Object.values(node.children)) {
      if (!child || !child.id) continue;
      setObjs.delete(child.id);
      collapseChildrenRecursively(child.id, setObjs);
    }
    return setObjs;
  };

  // Collect all descendant ids for a node
  const collectDescendantIds = (nodeId) => {
    const node = findNodeById(data, nodeId);
    const ids = [];
    const walk = (n) => {
      if (!n || !n.children) return;
      for (const c of Object.values(n.children)) {
        ids.push(c.id);
        walk(c);
      }
    };
    walk(node);
    return ids;
  };

  const onExpandToggle = (node) => {
    setExpandedSet((prev) => {
      const next = new Set(prev);
      const nodeId = node.id;
      const wasExpanded = next.has(nodeId);
      if (wasExpanded) {
        // Store previously expanded descendants for restore later
        const allDesc = collectDescendantIds(nodeId);
        const expandedDesc = allDesc.filter((id) => next.has(id));
        if (expandedDesc.length > 0) {
          prevExpandedByNodeRef.current.set(nodeId, new Set(expandedDesc));
        }

        // Collapse node and all descendants
        next.delete(nodeId);
        collapseChildrenRecursively(nodeId, next);

        // Update active highlight to parent if any
        const path = findPathToNode(data, nodeId) || [];
        if (path && path.length >= 2) {
          const parentNode = path[path.length - 2];
          setActiveExpandedNode(parentNode ? parentNode.id : null);
        } else if (activeExpandedNode === nodeId) {
          setActiveExpandedNode(null);
        }
      } else {
        // Expand node and restore previously expanded descendants if present
        next.add(nodeId);
        const saved = prevExpandedByNodeRef.current.get(nodeId);
        if (saved && saved.size > 0) {
          for (const id of saved) next.add(id);
          prevExpandedByNodeRef.current.delete(nodeId);
        }
        setActiveExpandedNode(nodeId);
      }
      return next;
    });
  };

  const prevScrollRef = useRef({ left: 0, top: 0 });

  const onSpreadToggle = (node) => {
    const containerEl = containerRef.current;
    if (!containerEl) {
      setSpreadNodeId((prev) => (prev === node.id ? null : node.id));
      return;
    }

    if (spreadNodeId === node.id) {
      setSpreadNodeId(null);
      requestAnimationFrame(() => {
        setTimeout(() => {
          const prev = prevScrollRef.current || { left: 0, top: 0 };
          containerEl.scrollTo({
            left: prev.left,
            top: prev.top,
            behavior: "smooth",
          });
        }, 120);
      });
    } else {
      prevScrollRef.current = {
        left: containerEl.scrollLeft,
        top: containerEl.scrollTop,
      };
      setSpreadNodeId(node.id);
    }
  };

  // Enhanced focus scroll with compression consideration
  useEffect(() => {
    if (!spreadNodeId) return;
    const container = containerRef.current;
    if (!container) return;

    const timer = setTimeout(() => {
      const nodeEl = container.querySelector(
        `[data-node-id="${spreadNodeId}"]`
      );
      if (!nodeEl) return;

      const containerRect = container.getBoundingClientRect();
      const elRect = nodeEl.getBoundingClientRect();

      const elLeftWithinContent =
        elRect.left - containerRect.left + container.scrollLeft;
      const elTopWithinContent =
        elRect.top - containerRect.top + container.scrollTop;

      const desiredLeftWithinContent = LEFT_MARGIN;
      const desiredTopWithinContent = Math.max(
        0,
        elTopWithinContent - container.clientHeight / 2 + elRect.height / 2
      );

      const newScrollLeft = Math.max(
        0,
        Math.round(elLeftWithinContent - desiredLeftWithinContent)
      );
      const newScrollTop = Math.max(0, Math.round(desiredTopWithinContent));

      container.scrollTo({
        left: newScrollLeft,
        top: newScrollTop,
        behavior: "smooth",
      });
    }, 120);

    return () => clearTimeout(timer);
  }, [spreadNodeId, treeLayout, contentSize]);

  // compute visible nodes with depth information
  const getVisibleNodes = (roots) => {
    const visibleNodes = [];
    const shouldShow = (node) => {
      if (!search) return true;
      const sq = search.toLowerCase();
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

    const recurse = (
      node,
      parentExpanded = true,
      depth = 0,
      parentActive = false
    ) => {
      if (!shouldShow(node)) return;

      // Add depth and parentActive to node for rendering
      node.depth = depth;
      node.parentActive = parentActive;
      if (node.parentId === null || parentExpanded) visibleNodes.push(node);

      if (node.children && expandedSet.has(node.id)) {
        for (const child of Object.values(node.children))
          recurse(
            child,
            expandedSet.has(node.id),
            depth + 1,
            node.id === activeExpandedNode ||
              (specialParents && specialParents.has(node.id))
          );
      } else {
        if (node.children) {
          for (const child of Object.values(node.children))
            recurse(
              child,
              false,
              depth + 1,
              node.id === activeExpandedNode ||
                (specialParents && specialParents.has(node.id))
            );
        }
      }
    };

    for (const r of Object.values(roots)) recurse(r);
    return visibleNodes;
  };

  // build list of visible nodes from treeLayout (which has x,y added)
  const visibleNodes = getVisibleNodes(treeLayout);

  // In vertical mode, compute non-overlapping positions and required width
  const verticalLayoutComputed = (() => {
    if (!visibleNodes || layoutMode !== "vertical") return null;
    const levels = new Map();
    for (const n of visibleNodes) {
      const d = n.depth || 0;
      if (!levels.has(d)) levels.set(d, []);
      levels.get(d).push(n);
    }
    const positions = new Map();
    const horizontalMargin = 80;
    const minGap = 40;
    const topMargin = LEFT_MARGIN;
    const levelSpacing = NODE_HEIGHT + Math.max(V_GAP, 20);
    const containerAvailWidth = Math.max(
      400,
      (renderedSize && renderedSize.width) || 1000
    );
    let requiredWidth = containerAvailWidth;

    const sortedDepths = Array.from(levels.keys()).sort((a, b) => a - b);
    for (const depth of sortedDepths) {
      const nodesAtLevel = levels.get(depth) || [];
      const count = nodesAtLevel.length;
      if (count === 0) continue;
      const widths = nodesAtLevel.map((n) =>
        (n.type || "").toLowerCase() === "sensor" ? 600 : 200
      );
      const totalNodesWidth = widths.reduce((a, b) => a + b, 0);
      const baseAvailable = containerAvailWidth - horizontalMargin * 2;
      const neededForMinGaps = totalNodesWidth + (count + 1) * minGap;
      const levelAvailable = Math.max(baseAvailable, neededForMinGaps);
      const gap = (levelAvailable - totalNodesWidth) / (count + 1);
      requiredWidth = Math.max(
        requiredWidth,
        levelAvailable + horizontalMargin * 2
      );

      let cursor = horizontalMargin + gap;
      for (let i = 0; i < count; i++) {
        const node = nodesAtLevel[i];
        const w = widths[i];
        const centerX = cursor + w / 2;
        const topY = topMargin + depth * levelSpacing;
        positions.set(node.id, { centerX, topY });
        cursor += w + gap;
      }
    }

    // Center single root at top center
    if (levels.has(0)) {
      const roots = levels.get(0) || [];
      if (roots.length === 1) {
        const root = roots[0];
        const prev = positions.get(root.id);
        if (prev)
          positions.set(root.id, { ...prev, centerX: requiredWidth / 2 });
      }
    }

    return { positions, requiredWidth };
  })();

  // Enhanced connector paths computation with depth awareness
  useEffect(() => {
    const computePaths = () => {
      const rootEl = containerRef.current;
      const svgEl = svgRef.current;
      const treeContainerEl = treeContainerRef.current;
      if (!rootEl || !svgEl || !treeContainerEl) return;

      // set container size
      const computedWidth =
        layoutMode === "vertical" && verticalLayoutComputed
          ? Math.max(
              verticalLayoutComputed.requiredWidth || 0,
              renderedSize.width
            )
          : renderedSize.width;
      treeContainerEl.style.width = computedWidth + "px";
      treeContainerEl.style.height = renderedSize.height + "px";

      const containerRect = rootEl.getBoundingClientRect();

      const rects = {};
      rootEl.querySelectorAll("[data-node-id]").forEach((el) => {
        const id = el.dataset.nodeId;
        const depth = parseInt(el.dataset.depth) || 0;
        const parentActive = el.dataset.parentActive === "true";

        const elRect = el.getBoundingClientRect();
        const x = elRect.left - containerRect.left + rootEl.scrollLeft;
        const y = elRect.top - containerRect.top + rootEl.scrollTop;

        // **FIX: Use actual measured width from DOM instead of hardcoded values**
        const actualWidth = elRect.width;
        const actualHeight = elRect.height;

        rects[id] = {
          left: x,
          top: y,
          right: x + actualWidth, // Use actual measured width
          bottom: y + actualHeight, // Use actual measured height
          width: actualWidth,
          height: actualHeight,
          depth: depth,
          parentActive: parentActive,
        };
      });

      const contentWidth = treeContainerEl.offsetWidth;
      const contentHeight = treeContainerEl.offsetHeight;
      svgEl.setAttribute("width", contentWidth);
      svgEl.setAttribute("height", contentHeight);
      svgEl.setAttribute("viewBox", `0 0 ${contentWidth} ${contentHeight}`);
      svgEl.style.width = contentWidth + "px";
      svgEl.style.height = contentHeight + "px";

      const newPaths = [];
      const rootsToWalk = spreadNodeId
        ? { [spreadNodeId]: findNodeById(data, spreadNodeId) }
        : data;

      const walk = (node) => {
        if (!node) return;
        if (node.children) {
          for (const child of Object.values(node.children)) {
            const parentVisible = !!rects[node.id];
            const childVisible = !!rects[child.id];
            const parentExpanded = expandedSet.has(node.id);
            if (parentVisible && childVisible && parentExpanded) {
              const p1 = rects[node.id];
              const p2 = rects[child.id];

              // Connection points depend on layout mode
              let x1, y1, x2, y2;
              if (layoutMode === "vertical") {
                x1 = p1.left + p1.width / 2;
                y1 = p1.bottom;
                x2 = p2.left + p2.width / 2;
                y2 = p2.top;
              } else {
                x1 = p1.right;
                y1 = p1.top + p1.height / 2;
                x2 = p2.left;
                y2 = p2.top + p2.height / 2;
              }

              // **FIX: Improved special connector detection**
              const isSpecialConnector =
                p2.depth >= 8 ||
                node.id === activeExpandedNode ||
                (specialParents && specialParents.has(node.id)) ||
                p2.parentActive === true;

              newPaths.push({
                x1,
                y1,
                x2,
                y2,
                depth: p2.depth,
                special: isSpecialConnector,
              });
            }
            walk(child);
          }
        }
      };

      for (const r of Object.values(rootsToWalk)) walk(r);
      setPaths(newPaths);
    };

    // initial
    computePaths();

    const canvas = containerRef.current;
    let raf = null;
    const onScroll = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => computePaths());
    };
    const onResize = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => computePaths());
    };

    if (canvas) {
      canvas.addEventListener("scroll", onScroll, { passive: true });
      const ro = new ResizeObserver(onResize);
      ro.observe(canvas);

      // **FIX: More comprehensive mutation observer to catch style changes**
      const mo = new MutationObserver((mutations) => {
        let shouldUpdate = false;
        mutations.forEach((mutation) => {
          if (
            mutation.type === "attributes" &&
            (mutation.attributeName === "style" ||
              mutation.attributeName === "class")
          ) {
            shouldUpdate = true;
          }
          if (mutation.type === "childList") {
            shouldUpdate = true;
          }
        });
        if (shouldUpdate) {
          onResize();
        }
      });
      mo.observe(canvas, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["style", "class", "data-depth", "data-parent-active"],
      });

      window.addEventListener("resize", onResize);

      return () => {
        canvas.removeEventListener("scroll", onScroll);
        ro.disconnect();
        mo.disconnect();
        window.removeEventListener("resize", onResize);
        if (raf) cancelAnimationFrame(raf);
      };
    } else {
      window.addEventListener("resize", onResize);
      return () => {
        window.removeEventListener("resize", onResize);
        if (raf) cancelAnimationFrame(raf);
      };
    }
  }, [
    expandedSet,
    activeExpandedNode,
    search,
    data,
    treeLayout,
    contentSize,
    spreadNodeId,
    specialParents,
    layoutMode,
    renderedSize,
  ]);

  const breadcrumbText = () => {
    if (spreadNodeId) {
      const path = findPathToNode(data, spreadNodeId);
      if (path && path.length) return path.map((n) => n.name).join(" › ");
      return "Focused subtree";
    }
    if (activeExpandedNode) {
      const p = findPathToNode(data, activeExpandedNode);
      return p.map((n) => n.name).join(" › ");
    }
    return "Click an expand (+) button to highlight a path";
  };

  useEffect(() => {
    if (containerRef.current) {
      const el = containerRef.current;
      if (layoutMode === "vertical") {
        // center horizontally and stick to top
        const centerX = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
        el.scrollTo({ left: centerX, top: 0, behavior: "auto" });
      } else {
        // scroll to the far right
        el.scrollTo({
          left: el.scrollWidth,
          top: el.scrollTop,
          behavior: "auto",
        });
      }
    }
  }, [spreadNodeId, treeLayout, contentSize, data, expandedSet, layoutMode]);

  return (
    <div ref={containerRef} className="canvas hide-scrollbar ">
      <div
        className=" fixed z-50 w-fit ml-8 top-2 p-2  rounded 
        flex items-center shadow-sm bg-white"
      >
        <strong style={{ fontSize: 13 }}>Navigation:</strong>
        <span className="ms-2" style={{ color: "#374151", fontSize: 13 }}>
          {breadcrumbText()}
        </span>
        {setLayoutMode && (
          <div className="ms-4 flex items-center gap-2">
            <button
              className="px-2 py-1 border rounded text-xs"
              onClick={() =>
                setLayoutMode(
                  layoutMode === "horizontal" ? "vertical" : "horizontal"
                )
              }
              title="Toggle layout orientation"
            >
              {layoutMode === "horizontal" ? "Vertical" : "Horizontal"}
            </button>
            <span className="text-gray-500 text-xs">Mode: {layoutMode}</span>
          </div>
        )}
      </div>

      <svg
        ref={svgRef}
        className="connector-svg"
        xmlns="http://www.w3.org/2000/svg"
      >
        {paths.map((p, idx) => {
          const x1 = p.x1,
            y1 = p.y1,
            x2 = p.x2,
            y2 = p.y2;
          // Adjust curve based on depth for better visual flow
          const depth = p.depth || 0;
          const isSpecial = !!p.special || depth >= 8;
          const curveFactor = isSpecial ? 0.15 : 0.25;
          let d;
          if (layoutMode === "vertical") {
            const dy = Math.max(40, Math.abs(y2 - y1) * curveFactor);
            const c1y = y1 + dy;
            const c2y = y2 - dy;
            d = `M ${x1} ${y1} C ${x1} ${c1y} ${x2} ${c2y} ${x2} ${y2}`;
          } else {
            const dx = Math.max(40, Math.abs(x2 - x1) * curveFactor);
            const c1x = x1 + dx;
            const c2x = x2 - dx;
            d = `M ${x1} ${y1} C ${c1x} ${y1} ${c2x} ${y2} ${x2} ${y2}`;
          }
          return (
            <path
              key={idx}
              className={`connector-path ${
                isSpecial ? "ninth-level-connector special-connector" : ""
              }`}
              d={d}
            ></path>
          );
        })}
      </svg>

      <div
        className="tree-container mb-10"
        ref={treeContainerRef}
        style={{
          width:
            layoutMode === "vertical" && verticalLayoutComputed
              ? Math.max(
                  verticalLayoutComputed.requiredWidth || 0,
                  renderedSize.width
                )
              : renderedSize.width,
          height: renderedSize.height,
        }}
      >
        {visibleNodes.map((node) => {
          const style = (() => {
            if (layoutMode === "vertical") {
              const rec =
                verticalLayoutComputed &&
                verticalLayoutComputed.positions &&
                verticalLayoutComputed.positions.get(node.id);
              if (rec)
                return {
                  left: rec.centerX,
                  top: rec.topY,
                  transform: "translateX(-50%)",
                };
              // Fallback to axis swap if no computed position
              return { left: node.y, top: node.x };
            }
            return { left: node.x, top: node.y };
          })();
          return (
            <TreeNode
              key={node.id}
              node={node}
              onExpandToggle={() => onExpandToggle(node)}
              onSpreadToggle={() => onSpreadToggle(node)}
              expanded={expandedSet.has(node.id)}
              active={activeExpandedNode === node.id}
              style={style}
              depth={node.depth || 0}
              parentActive={node.parentActive || false}
              spreadNodeId={spreadNodeId}
            />
          );
        })}
      </div>
    </div>
  );
}
