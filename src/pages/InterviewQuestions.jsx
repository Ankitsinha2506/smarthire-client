import {
  ChevronDown,
  Upload,
  Download,
  Search,
  MessageSquare,
  FileSpreadsheet,
  UsersRound,
  ClipboardList,
  CheckCircle2,
} from "lucide-react";
import "./questions-polish.css";
import React, { useRef, useState } from "react";
import { useAuth } from "../App";
import { api, download } from "../api";
import Pagination from "../components/Pagination";
import usePagedData from "../hooks/usePagedData";
import { formatInterviewDate, formatInterviewTime } from "../time";

import { getDateRange, rangeOptions } from "../dateRanges";

const todayIST = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const endpoint = "/questions";

function QuestionRow({ item, canWrite, canDownload, onDownload, onSave }) {
  const [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await api(endpoint + "/" + item.source + "-" + item._id, {
        method: "POST",
        body: JSON.stringify({ questions: draft }),
      });
      setDraft("");
      setMessage("Questions saved.");
      onSave();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className={`interview-question-card ${item.questions.length ? "has-questions" : "no-questions"}`}>
      <summary>
        <span className="q-person-wrap">
          <span className="q-avatar" aria-hidden="true">
            {String(item.candidateName || "IN").slice(0, 2).toUpperCase()}
          </span>
          <span className="question-person">
            <strong>{item.candidateName}</strong>
            <small>{item.companyName}</small>
          </span>
        </span>
        <span className="question-appointment">
          {formatInterviewDate(item.interviewDate)} ·{" "}
          {formatInterviewTime(item.interviewTime).replace(
            /:00 (AM|PM)$/,
            " $1",
          )}
        </span>
        <span className="question-tally">
          <MessageSquare size={15} aria-hidden="true" />
          {item.questions.length}{" "}
          {item.questions.length === 1 ? "question" : "questions"}
        </span>
        <ChevronDown
          className="question-disclosure"
          size={17}
          aria-hidden="true"
        />
      </summary>
      <div className="question-card-content">
        <div className="question-context">
          {[item.candidateEmail, item.technology, ...(item.rounds || [])]
            .filter(Boolean)
            .map((value, i) => (
              <span key={i}>{value}</span>
            ))}
        </div>
        <div className={"question-workspace" + (canWrite ? " writable" : "")}>
          <section>
            <h3>Recorded questions</h3>
            {item.questions.length ? (
              <ol>
                {item.questions.map((question) => (
                  <li key={question}>{question}</li>
                ))}
              </ol>
            ) : (
              <p className="question-empty">No questions recorded yet.</p>
            )}
          </section>
          {canWrite && (
            <form onSubmit={save}>
              <label>
                Add questions
                <textarea
                  required
                  rows="4"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Enter one question per line"
                />
              </label>
              <button className="primary" disabled={busy || !draft.trim()}>
                {busy ? "Saving…" : "Save questions"}
              </button>
              {message && <small role="status">{message}</small>}
            </form>
          )}
        </div>
        {(canWrite || canDownload) && (
          <footer>
            {canWrite && (
              <small>
                Interview ID{" "}
                <code>
                  {item.source}-{item._id}
                </code>
              </small>
            )}
            {canDownload && (
              <div className="question-exports">
                <button
                  onClick={() =>
                    onDownload(
                      item.candidateEmail
                        ? { candidateEmail: item.candidateEmail }
                        : { candidateName: item.candidateName },
                    )
                  }
                >
                  <Download size={15} /> Download candidate
                </button>
                <button
                  onClick={() => onDownload({ companyName: item.companyName })}
                >
                  <Download size={15} /> Download company
                </button>
              </div>
            )}
          </footer>
        )}
      </div>
    </details>
  );
}

export default function InterviewQuestions() {
  const { user } = useAuth(),
    file = useRef(null);
  const [field, setField] = useState("all");
  const [search, setSearch] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState("today");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const bounds =
    period === "custom"
      ? custom
      : getDateRange(period, new Date(todayIST() + "T12:00:00"));
  const filters = { field, ...bounds };
  const paging = usePagedData(
    endpoint + "?" + new URLSearchParams(filters),
    search,
  );
  const canWrite = ["admin", "staff"].includes(user.role);
  const canDownload =
    user.role !== "staff" || user.permissions?.exportInterviews !== false;
  function selectDate(key, value) {
    const next = { ...bounds, [key]: value };
    setCustom(next);
    setPeriod(next.from || next.to ? "custom" : "all");
    paging.setPage(1);
  }
  function selectPeriod(value) {
    setPeriod(value);
    paging.setPage(1);
  }
  async function exportRows(filters) {
    try {
      setMessage("");
      await download(
        endpoint + "/download?" + new URLSearchParams(filters),
        "interview-questions.xlsx",
      );
    } catch (error) {
      setMessage(error.message);
    }
  }
  async function importFile(event) {
    const workbook = event.target.files[0];
    event.target.value = "";
    if (!workbook) return;
    setBusy(true);
    setMessage("");
    try {
      const data = new FormData();
      data.append("file", workbook);
      const result = await api(endpoint + "/import", {
        method: "POST",
        body: data,
      });
      setMessage(
        [
          result.saved + " rows processed.",
          ...result.errors.map((e) => "Row " + e.row + " — " + e.message),
        ].join("\n"),
      );
      paging.load();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel tablepanel question-bank">
      <div className="pagehead">
        <div>
          <h1>Interview questions</h1>
          <p>
            {paging.result.candidates || 0} candidates · {paging.result.total}{" "}
            interviews
          </p>
        </div>
        <div className="headbuttons">
          {canWrite && (
            <>
              <input
                type="file"
                accept=".xlsx"
                ref={file}
                hidden
                onChange={importFile}
              />
              <button
                className="primary"
                disabled={busy}
                onClick={() => file.current.click()}
              >
                <Upload size={16} /> {busy ? "Uploading…" : "Upload Excel"}
              </button>
            </>
          )}
          {canDownload && (
            <>
              <button
                className="secondary"
                onClick={() => exportRows({ search, ...filters })}
              >
                <Download size={16} /> Download results
              </button>
              <button className="secondary" onClick={() => exportRows({})}>
                Download all
              </button>
            </>
          )}
        </div>
      </div>
      <div className="q-stats" aria-label="Question bank summary">
        <article className="q-stat">
          <div><span>Candidates</span><strong>{paging.result.candidates ?? 0}</strong></div>
          <i className="violet"><UsersRound size={18} /></i>
        </article>
        <article className="q-stat">
          <div><span>Total interviews</span><strong>{paging.result.total ?? 0}</strong></div>
          <i className="blue"><ClipboardList size={18} /></i>
        </article>
        <article className="q-stat">
          <div><span>With questions</span><strong>{paging.result.items.filter((x) => x.questions?.length > 0).length}</strong></div>
          <i className="green"><CheckCircle2 size={18} /></i>
        </article>
        <article className="q-stat">
          <div><span>Total questions</span><strong>{paging.result.items.reduce((sum, x) => sum + (x.questions?.length || 0), 0)}</strong></div>
          <i className="amber"><MessageSquare size={18} /></i>
        </article>
      </div>
      <div className="question-search-panel">
        <div className="question-search-fields question-range-toolbar">
          <label>
            Search by
            <span className="question-input-shell">
              <select
                value={field}
                onChange={(e) => {
                  setField(e.target.value);
                  paging.setPage(1);
                }}
              >
                <option value="all">Everything</option>
                <option value="companyName">Company</option>
                <option value="candidateName">Candidate</option>
                <option value="questions">Question text</option>
              </select>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="question-select-arrow"
              />
            </span>
          </label>
          <label>
            Search
            <span className="question-input-shell">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                placeholder={
                  {
                    all: "Search interviews…",
                    companyName: "Company name…",
                    candidateName: "Candidate name…",
                    questions: "Words in a question…",
                  }[field]
                }
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  paging.setPage(1);
                }}
              />
            </span>
          </label>
          <label>
            From date
            <span className="question-input-shell">
              <input
                type="date"
                value={bounds.from}
                max={bounds.to || undefined}
                onChange={(e) => selectDate("from", e.target.value)}
              />
            </span>
          </label>
          <label>
            To date
            <span className="question-input-shell">
              <input
                type="date"
                value={bounds.to}
                min={bounds.from || undefined}
                onChange={(e) => selectDate("to", e.target.value)}
              />
            </span>
          </label>
          <label>
            Date range
            <span className="question-input-shell">
              <select
                value={period}
                onChange={(e) => selectPeriod(e.target.value)}
              >
                {period === "custom" && (
                  <option value="custom">Custom range</option>
                )}
                {rangeOptions.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="question-select-arrow"
              />
            </span>
          </label>
        </div>
      </div>
      {canWrite && (
        <p className="question-import-note">
          <FileSpreadsheet size={16} aria-hidden="true" />{" "}
          <span>
            For Excel uploads, use the <strong>Interview ID</strong> and{" "}
            <strong>Question</strong> columns from a download.
          </span>
        </p>
      )}
      {message && (
        <p role="status" style={{ whiteSpace: "pre-line" }}>
          {message}
        </p>
      )}
      {paging.error && <p role="alert">{paging.error}</p>}
      {paging.loading ? (
        <p>Loading interviews…</p>
      ) : (
        !paging.error &&
        (paging.result.items.length ? (
          paging.result.items.map((item) => (
            <QuestionRow
              key={item.source + item._id}
              item={item}
              canWrite={canWrite}
              canDownload={canDownload}
              onDownload={exportRows}
              onSave={paging.load}
            />
          ))
        ) : (
          <p>No interviews match these filters.</p>
        ))
      )}
      <Pagination {...paging} total={paging.result.total} />
    </section>
  );
}
