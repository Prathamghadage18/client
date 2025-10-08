// src/data.js
import { normalizeData } from "./normalizeData";

const baseUrl = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

/**
 * fetchTreeData(excelPath)
 * - Default endpoint expects Django at /api/tree/from-file/
 * - excelPath optional query param (server must accept it)
 */
export async function fetchTreeData(excelPath = null) {
  try {
    let url = `${baseUrl}/api/tree/from-file/`;
    if (excelPath) {
      const qs = `?path=${encodeURIComponent(excelPath)}`;
      url = `${url}${qs}`;
    }

    const res = await fetch(url, { method: "GET" });

    if (!res.ok) {
      const t = await res.text().catch(() => res.statusText);
      throw new Error(`Status ${res.status} — ${t}`);
    }

    // Read as text first to guard against invalid JSON tokens (NaN)
    const rawText = await res.text();
    // Replace bare NaN tokens (common culprit) with null so JSON.parse won't fail.
    // This is conservative; server should ideally return valid JSON.
    const safeText = rawText.replace(/\bNaN\b/g, "null");
    let json;
    try {
      json = JSON.parse(safeText);
    } catch (e) {
      // If parsing still fails, attempt res.json() fallback (some servers set correct headers)
      try {
        // Attempt to re-fetch as json (rare path)
        json = await res.json();
      } catch (e2) {
        console.error("Failed to parse backend response as JSON", e, e2);
        throw e;
      }
    }

    // Normalize into the rooted mapping the UI expects
    const normalized = normalizeData(json);
    return normalized;
  } catch (err) {
    console.error("fetchTreeData failed:", err);
    return {};
  }
}

/**
 * uploadTreeData(file)
 * - Uploads Excel file to /api/tree/upload/, processes it, returns normalized tree data
 */
export async function uploadTreeData(file) {
  try {
    const url = `${baseUrl}/api/tree/upload/`;
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch(url, {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const t = await res.text().catch(() => res.statusText);
      throw new Error(`Status ${res.status} — ${t}`);
    }

    // Read as text first to guard against invalid JSON tokens (NaN)
    const rawText = await res.text();
    // Replace bare NaN tokens (common culprit) with null so JSON.parse won't fail.
    // This is conservative; server should ideally return valid JSON.
    const safeText = rawText.replace(/\bNaN\b/g, "null");
    let json;
    try {
      json = JSON.parse(safeText);
    } catch (e) {
      // If parsing still fails, attempt res.json() fallback (some servers set correct headers)
      try {
        // Attempt to re-fetch as json (rare path)
        json = await res.json();
      } catch (e2) {
        console.error("Failed to parse backend response as JSON", e, e2);
        throw e;
      }
    }

    // Normalize into the rooted mapping the UI expects
    const normalized = normalizeData(json);
    return normalized;
  } catch (err) {
    console.error("uploadTreeData failed:", err);
    return {};
  }
}
