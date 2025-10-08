import React, { useMemo, useState } from "react";
import {
  countSensors,
  findPathToNode,
  buildVisibleLevels,
  collapseChildrenRecursivelyInData,
} from "../utils/layout";

export default function Sidebar({
  data,
  expandedSet,
  setExpandedSet,
  setActiveExpandedNode,
  search,
  setSearch,
  setSpecialParents,
  onUpload,
}) {
  const stats = useMemo(() => countSensors(data), [data]);

  // Build levels according to current data, expandedSet and search
  const levels = useMemo(
    () => buildVisibleLevels(data, expandedSet, search),
    [data, expandedSet, search]
  );

  // Whether we can expand next (there exists at least one node in the deepest visible level that has children)
  const canExpandNext = useMemo(() => {
    if (!levels || levels.length === 0) return false;
    const lastLevel = levels[levels.length - 1];
    return lastLevel.some(
      (n) => n.children && Object.keys(n.children).length > 0
    );
  }, [levels]);

  // Whether we can collapse prev (there is more than one visible level)
  const canCollapsePrev = useMemo(() => {
    return !!(levels && levels.length > 1);
  }, [levels]);

  const onExpandNext = () => {
    if (!levels || levels.length === 0) return;

    const lastLevel = levels[levels.length - 1];
    const idsToExpand = lastLevel
      .filter((n) => n.children && Object.keys(n.children).length > 0)
      .map((n) => n.id);

    if (idsToExpand.length === 0) return;

    setExpandedSet((prev) => {
      const s = new Set(prev);
      idsToExpand.forEach((id) => s.add(id));
      return s;
    });

    // Mark all parents in this level as special so their children get 9th-level behaviour
    setSpecialParents(new Set(idsToExpand));

    setActiveExpandedNode(null);
  };

  const onCollapsePrev = () => {
    if (!levels || levels.length <= 1) return;

    const parentLevelIndex = levels.length - 2;
    const parentLevel = levels[parentLevelIndex];

    setExpandedSet((prev) => {
      const s = new Set(prev);
      for (const node of parentLevel) {
        // remove the parent-level node from expanded set and also collapse all its descendants
        s.delete(node.id);
        collapseChildrenRecursivelyInData(data, node.id, s);
      }
      return s;
    });

    // Determine parents of these parent-level nodes (one level up)
    const parents = new Set();
    for (const node of parentLevel) {
      const path = findPathToNode(data, node.id) || [];
      if (path && path.length >= 2) {
        const parentNode = path[path.length - 2];
        if (parentNode && parentNode.id) parents.add(parentNode.id);
      }
    }

    // Mark those parents as special so their children (the collapsed nodes) get 9th-level behaviour
    setSpecialParents(parents);

    // If there's at least one parent, set the first as the activeExpandedNode so collapsed nodes behave as its children
    const firstParent = parents.values().next();
    if (!firstParent.done) {
      setActiveExpandedNode(firstParent.value);
    } else {
      setActiveExpandedNode(null);
    }
  };

  const [close, setclose] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFileChange = (e) => {
    setSelectedFile(e.target.files[0]);
  };

  const handleUpload = () => {
    if (selectedFile && onUpload) {
      onUpload(selectedFile);
    }
  };

  return (
    <main className=" w-fit h-fit">
      {close ? (
        <div
          className=" absolute z-20 text-xl font-semibold text-white bg-blue-500 px-2 py-1 rounded-sm m-2 flex items-center"
          onClick={() => setclose(false)}
        >
          ☰
        </div>
      ) : (
        <aside
          className=" h-screen overflow-hidden sidebar bg-white p-3"
          aria-label="Sidebar"
        >
          <div className="d-flex align-items-center mb-2">
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 8,
                background: "#2563eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
              }}
            >
              <i className="fas fa-industry" aria-hidden="true"></i>
            </div>
            <div className="ms-2 w-full">
              <div className="  flex justify-between ">
                <div>
                  <h2 style={{ fontSize: 18, margin: 0 }}>Sensor Management</h2>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>
                    Demo — Tree Layout
                  </div>
                </div>
                <div>
                  <button
                    className=" text-lg font-extralight text-gray-500 font-mono pb-[1px] px-[10px] rounded-full border hover:bg-slate-50 border-gray-400 flex items-center"
                    onClick={() => setclose(!close)}
                  >
                    x
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mb-2 position-relative">
            <i
              className="fas fa-search"
              style={{
                position: "absolute",
                left: 12,
                top: 10,
                color: "#9ca3af",
              }}
              aria-hidden="true"
            ></i>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search nodes, sensors, values..."
              className="form-control ps-5"
              aria-label="Search nodes"
            />
          </div>

          <div className="mb-3">
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="form-control mb-2"
            />
            <button
              className="btn btn-primary w-100"
              onClick={handleUpload}
              disabled={!selectedFile}
            >
              Upload Excel & Load Tree
            </button>
          </div>

          <div
            className="d-flex gap-2 mb-3"
            role="group"
            aria-label="Expand or collapse levels step by step"
          >
            <button
              className="btn btn-success flex-grow-1 d-flex align-items-center justify-content-center"
              onClick={onExpandNext}
              title="Expand next level"
              disabled={!canExpandNext}
            >
              <i
                className="fas fa-expand-arrows-alt me-2"
                aria-hidden="true"
              ></i>
              <strong>Expand Next</strong>
            </button>
            <button
              className="btn btn-danger flex-grow-1 d-flex align-items-center justify-content-center"
              onClick={onCollapsePrev}
              title="Collapse previous level"
              disabled={!canCollapsePrev}
            >
              <i
                className="fas fa-compress-arrows-alt me-2"
                aria-hidden="true"
              ></i>
              <strong>Collapse Prev</strong>
            </button>
          </div>

          <div className="overview p-2 mb-3">
            <div style={{ fontSize: 13, fontWeight: 700, color: "#92400e" }}>
              System Overview
            </div>
            <div className="d-flex gap-2 mt-2">
              <div className="stat p-2 bg-white rounded shadow-sm w-50 text-center">
                <div
                  style={{ fontSize: 18, fontWeight: 800, color: "#111827" }}
                >
                  {stats.total}
                </div>
                <div style={{ fontSize: 12, color: "#6b7280" }}>
                  Total Sensors
                </div>
              </div>
              <div className="stat p-2 bg-white rounded shadow-sm w-50 text-center">
                <div
                  style={{ fontSize: 18, fontWeight: 800, color: "#059669" }}
                >
                  {stats.online}
                </div>
                <div style={{ fontSize: 12, color: "#6b7280" }}>Online</div>
              </div>
            </div>
            <div className="d-flex gap-2 mt-2">
              <div className="stat p-2 bg-white rounded shadow-sm w-50 text-center">
                <div
                  style={{ fontSize: 18, fontWeight: 800, color: "#f59e0b" }}
                >
                  {stats.warning}
                </div>
                <div style={{ fontSize: 12, color: "#6b7280" }}>Warning</div>
              </div>
              <div className="stat p-2 bg-white rounded shadow-sm w-50 text-center">
                <div
                  style={{ fontSize: 18, fontWeight: 800, color: "#ef4444" }}
                >
                  {stats.offline}
                </div>
                <div style={{ fontSize: 12, color: "#6b7280" }}>Offline</div>
              </div>
            </div>
          </div>
        </aside>
      )}
    </main>
  );
}
