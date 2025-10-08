import React from "react";
import spreadIcon from "../assets/collapseIcon.png"; // Adjust path as needed
import unspreadIcon from "../assets/restoreIcon.png"; // Adjust path as needed

const nodeIconClass = (type) => {
  switch (type) {
    case "manufacturer":
      return "icon-manufacturer";
    case "segment":
      return "icon-segment";
    case "site":
      return "icon-site";
    case "plant":
      return "icon-plant";
    case "function":
      return "icon-function";
    case "system":
      return "icon-system";
    case "machine":
      return "icon-machine";
    case "stage":
      return "icon-stage";
    case "sensor":
      return "icon-sensor";
    default:
      return "icon-manufacturer";
  }
};

export default function TreeNode({
  node,
  onExpandToggle,
  onSpreadToggle,
  expanded,
  active,
  style,
  depth = 0,
  parentActive = false,
  spreadNodeId, // ✅ pass this down from TreeCanvas
}) {
  const left = typeof style.left === "number" ? `${style.left}px` : style.left;
  const top = typeof style.top === "number" ? `${style.top}px` : style.top;

  // Special handling
  const isSpecialNode = depth >= 8 || (node.parentActive && depth > 0);

  // Default sizes
  let nodeWidth = isSpecialNode ? "fit" : 200;
  let nodeHeight = isSpecialNode ? "fit" : 160;

  // ✅ Override for sensor-level nodes only
  if (node.type === "sensor") {
    nodeWidth = 200 * 3; // 3x width
    nodeHeight = 160 * (1 / 3); // 2/3 height
  }

  // ✅ This node is currently spread if its id matches spreadNodeId
  const isSpread = spreadNodeId === node.id;

  return (
    <div
      data-node-id={node.id}
      data-parent-active={parentActive.toString()}
      data-depth={depth}
      data-is-special={isSpecialNode.toString()}
      data-original-width={isSpecialNode ? "400" : "225"}
      data-original-height={isSpecialNode ? "100" : "160"}
      className={`tree-node ${active ? "selected" : ""} ${
        isSpecialNode ? "ninth-level" : ""
      } ${node.type === "sensor" ? "sensor-node" : ""}`}
      style={{
        left,
        top,
        width: `${nodeWidth}px`,
        height: `${nodeHeight}px`,
        minHeight: `${nodeHeight}px`,
      }}
    >
      <div
        className="node-content"
        style={{
          transform: isSpecialNode ? "" : "none",
          transformOrigin: "top left",
          width: isSpecialNode ? "full" : "100%",
          height: isSpecialNode ? "full" : "100%",
        }}
      >
        <div className="node-header">
          <div className={`node-icon ${nodeIconClass(node.type)}`}>
            <i
              className={
                node.type === "sensor"
                  ? node.status === "online"
                    ? "fas fa-circle"
                    : node.status === "warning"
                    ? "fas fa-exclamation-triangle"
                    : "fas fa-times-circle"
                  : node.type === "manufacturer"
                  ? "fas fa-industry"
                  : node.type === "segment"
                  ? "fas fa-sitemap"
                  : node.type === "site"
                  ? "fas fa-map-marker-alt"
                  : node.type === "plant"
                  ? "fas fa-building"
                  : node.type === "function"
                  ? "fas fa-cogs"
                  : node.type === "system"
                  ? "fas fa-microchip"
                  : node.type === "machine"
                  ? "fas fa-robot"
                  : "fas fa-layer-group"
              }
            ></i>
          </div>
          <div className="node-text-content">
            <div className="node-title">{node.name}</div>
            <div className="node-meta">
              {node.type} {node.value ? `· ${node.value}` : ""}
            </div>
          </div>
        </div>

        <div className="node-description">{node.description}</div>

        {/* Spread / Unspread button */}
        <div
          className="spread-button"
          onClick={(e) => {
            e.stopPropagation();
            onSpreadToggle();
          }}
          title={isSpread ? "Unspread (restore view)" : "Spread (focus here)"}
          aria-pressed={isSpread}
        >
          <img
            src={isSpread ? unspreadIcon : spreadIcon}
            alt={isSpread ? "Unspread" : "Spread"}
            style={{ width: "16px", height: "16px" }}
          />
        </div>

        {/* Expand / Collapse button */}
        {node.children && Object.keys(node.children).length > 0 && (
          <div
            className={`expand-button ${expanded ? "expanded" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              onExpandToggle();
            }}
            title={expanded ? "Collapse" : "Expand"}
            aria-expanded={expanded}
          >
            <i className={`fas ${expanded ? "fa-minus" : "fa-plus"}`}></i>
          </div>
        )}
      </div>
    </div>
  );
}
