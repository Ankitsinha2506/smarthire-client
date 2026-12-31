import React, { useMemo, useState } from "react";
import { Database, RefreshCw, Search, Table2, X } from "lucide-react";
import Pagination from "../components/Pagination";
import DateRangeFilter from "../components/DateRangeFilter";
import usePagedData from "../hooks/usePagedData";
import { getDateRange } from "../dateRanges";
import "./google-sheet.css";

export default function GoogleSheet() {
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState("today");
  const [bounds, setBounds] = useState(() => getDateRange("today"));
  const [technology, setTechnology] = useState("");
  const [status, setStatus] = useState("");
  const [round, setRound] = useState("");

  const sheetPath = useMemo(() => {
    const params = new URLSearchParams();
    if (bounds.from) params.set("from", bounds.from);
    if (bounds.to) params.set("to", bounds.to);
    if (technology) params.set("technology", technology);
    if (status) params.set("status", status);
    if (round) params.set("round", round);
    const qs = params.toString();
    return qs ? `/google-sheet?${qs}` : "/google-sheet";
  }, [bounds.from, bounds.to, technology, status, round]);

  const paging = usePagedData(sheetPath, query);
  const { result, loading, error, load, setPage } = paging;
  const rows = result.rows || [];
  const options = result.filterOptions || { technologies: [], statuses: [], rounds: [] };
  const responseLabel = result.scope === "today" ? "responses for today" : "total responses";
  const hasFilters = Boolean(query || bounds.from || bounds.to || technology || status || round);

  function selectPeriod(key) {
    setPeriod(key);
    setBounds(getDateRange(key));
    setPage(1);
  }

  function clearFilters() {
    setQuery("");
    setPeriod("all");
    setBounds({ from: "", to: "" });
    setTechnology("");
    setStatus("");
    setRound("");
    setPage(1);
  }

  return (
    <section className="panel tablepanel sheet-panel">
      <div className="sheet-hero">
        <div className="sheet-title">
          <span className="sheet-title-icon"><Database size={22} /></span>
          <div>
            <span className="eyebrow">GOOGLE FORM RESPONSES</span>
            <h1>Linked response sheet</h1>
            <p>Review, filter, and search every response synced from your connected form.</p>
          </div>
        </div>
        <button className="sheet-refresh" onClick={load} disabled={loading}>
          <RefreshCw className={loading ? "spinning" : ""} size={17} />
          {loading ? "Syncing…" : "Refresh sheet"}
        </button>
      </div>

      <div className="sheet-summary">
        <span><b>{result.responseTotal ?? result.total}</b> {responseLabel}</span>
        <span>Live Google Sheet connection</span>
      </div>

      {error && <div className="alert sheet-alert">{error}</div>}

      <div className="gs-controls">
        <div className="gs-top-row">
          <DateRangeFilter value={period} onChange={selectPeriod} />
          {hasFilters && (
            <button type="button" className="secondary" style={{ minHeight: 38, padding: "0 14px", fontSize: 12.5, flexShrink: 0 }} onClick={clearFilters}>
              <X size={14} /> Clear filters
            </button>
          )}
        </div>

        <div className="gs-search-row">
          <label className="search sheet-search">
            <Search />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Search candidates, dates, companies…"
            />
          </label>
          <span className="sheet-count">
            <Table2 size={17} />
            <b>{result.total ?? rows.length}</b> matched
          </span>
        </div>

        <div className="gs-filter-grid">
          <label className="gs-field">
            <span>Technology</span>
            <select
              value={technology}
              aria-label="Filter by technology"
              onChange={(e) => { setTechnology(e.target.value); setPage(1); }}
            >
              <option value="">All technologies</option>
              {options.technologies.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="gs-field">
            <span>Round</span>
            <select
              value={round}
              aria-label="Filter by round"
              onChange={(e) => { setRound(e.target.value); setPage(1); }}
            >
              <option value="">All rounds</option>
              {options.rounds.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="gs-field">
            <span>Status</span>
            <select
              value={status}
              aria-label="Filter by status"
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            >
              <option value="">All statuses</option>
              {options.statuses.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="gs-field">
            <span>From date</span>
            <input
              type="date"
              value={bounds.from}
              onChange={(e) => {
                setPeriod("custom");
                setBounds((prev) => ({ ...prev, from: e.target.value }));
                setPage(1);
              }}
            />
          </label>
          <label className="gs-field">
            <span>To date</span>
            <input
              type="date"
              value={bounds.to}
              onChange={(e) => {
                setPeriod("custom");
                setBounds((prev) => ({ ...prev, to: e.target.value }));
                setPage(1);
              }}
            />
          </label>
        </div>
      </div>

      <div className="tablewrap sheet-table-wrap">
        <table>
          <thead>
            <tr>{result.headers.map((header) => <th key={header}>{header}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={Math.max(result.headers.length, 1)} className="empty">Reading Google Sheet…</td></tr>
            ) : rows.length ? (
              rows.map((row) => (
                <tr key={row.__row}>
                  {result.headers.map((header) => <td key={header}>{row[header] || "—"}</td>)}
                </tr>
              ))
            ) : (
              <tr><td colSpan={Math.max(result.headers.length, 1)} className="empty">No Google Sheet responses match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination {...paging} pageSizes={[10, 20, 50, 100]} allowAll />
    </section>
  );
}
