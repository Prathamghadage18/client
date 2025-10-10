import React, { useEffect, useState } from "react";
import Sidebar from "./components/Sidebar";
import TreeCanvas from "./components/TreeCanvas";
import { fetchTreeData, uploadTreeData } from "./utils/data"; // ✅ now fetching from backend

export default function App() {
  const [data, setData] = useState(null);
  const [expandedSet, setExpandedSet] = useState(new Set());
  const [activeExpandedNode, setActiveExpandedNode] = useState(null);
  const [specialParents, setSpecialParents] = useState(new Set());
  const [search, setSearch] = useState("");
  const [spreadNodeId, setSpreadNodeId] = useState(null);
  const [layoutMode, setLayoutMode] = useState("horizontal");
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState(null);

  // Removed initial load to make upload dynamic; tree loads only after file upload

  const handleUpload = async (file) => {
    try {
      setUploadLoading(true);
      setUploadError(null);

      const tree = await uploadTreeData(file);

      if (!tree || Object.keys(tree).length === 0) {
        throw new Error("Empty tree data received from uploaded file");
      }

      // Reset states for new tree
      setData(tree);
      setExpandedSet(new Set());
      setActiveExpandedNode(null);
      setSpecialParents(new Set());
      setSearch("");
      setSpreadNodeId(null);
      setLayoutMode("horizontal");
    } catch (err) {
      console.error("Failed to upload and load tree data:", err);
      setUploadError(err.message || "Unknown error while uploading data");
    } finally {
      setUploadLoading(false);
    }
  };

  if (uploadLoading) {
    return (
      <div className="flex items-center justify-center h-screen text-gray-600 text-lg font-semibold">
        Uploading and processing Excel file...
      </div>
    );
  }

  if (uploadError) {
    return (
      <div className="flex items-center justify-center h-screen text-red-600 text-lg font-semibold">
        Failed to upload Excel file.
        <br />
        {uploadError}
      </div>
    );
  }

  return (
    <div className="flex h-screen app">
      {/* Sidebar */}
      <Sidebar
        data={data}
        expandedSet={expandedSet}
        setExpandedSet={setExpandedSet}
        activeExpandedNode={activeExpandedNode}
        setActiveExpandedNode={setActiveExpandedNode}
        specialParents={specialParents}
        setSpecialParents={setSpecialParents}
        search={search}
        setSearch={setSearch}
        spreadNodeId={spreadNodeId}
        onUpload={handleUpload}
      />

      {/* Canvas */}
      <main className="w-full overflow-scroll main hide-scrollbar">
        {data ? (
          <TreeCanvas
            data={data}
            setData={setData}
            expandedSet={expandedSet}
            setExpandedSet={setExpandedSet}
            activeExpandedNode={activeExpandedNode}
            setActiveExpandedNode={setActiveExpandedNode}
            specialParents={specialParents}
            search={search}
            spreadNodeId={spreadNodeId}
            setSpreadNodeId={setSpreadNodeId}
            layoutMode={layoutMode}
            setLayoutMode={setLayoutMode}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-600 text-lg font-semibold">
            No tree data loaded. Please upload an Excel file using the sidebar.
          </div>
        )}
      </main>
    </div>
  );
}
