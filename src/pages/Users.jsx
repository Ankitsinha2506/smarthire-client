import './delete-staff-dialog.css';
import './users-tabs.css';
import {useRefreshEffect} from '../hooks/useWorkspaceRefresh';
import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { api } from "../api";
import {
  UserPlus,
  Trash2,
  X,
  Search,
  UsersRound,
  CalendarCheck2,
  Trophy,
  Activity,
  ShieldCheck,
  Settings2,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
function PwdInput({ value, onChange, minLength }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pwd-wrap">
      <input
        required
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        minLength={minLength}
      />
      <button
        type="button"
        className="pwd-toggle"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

const permissionOptions = [
  ["questions", "Interview questions", "View and fill questions for assigned interviews"],
  ["dashboard", "Dashboard", "View staff dashboard and analytics"],
  ["interviews", "Interview section", "View interview records and details"],
  ["createInterview", "Create schedules", "Add new interview schedules"],
  ["exportInterviews", "Export Excel", "Download filtered interview data"],
  ["selfAssign", "Self support", "Mark themselves as interview support"],
  ["googleSheet", "Google Sheet data", "View linked Google Form responses"],
];
const defaultPermissions = Object.fromEntries(
  permissionOptions.map(([key]) => [key, key !== "questions"]),
);
const totalPermissionSlots = permissionOptions.length + 1;
const nameOnly = (value) => value.replace(/[^A-Za-z\s]/g, "");
const mobileOnly = (value) => value.replace(/\D/g, "").slice(0, 10);

function enabledPermissionCount(permissions = {}) {
  const value = { ...defaultPermissions, ...permissions };
  const enabledFeatures = permissionOptions.filter(
    ([key]) => value[key] !== false,
  ).length;

  // Google Sheet visibility is the seventh configurable access setting.
  // It only applies while Google Sheet access itself is enabled.
  const hasSheetVisibility =
    value.googleSheet !== false && ["today", "all"].includes(value.googleSheetScope || "today");

  return enabledFeatures + Number(hasSheetVisibility);
}

export default function Users({ section = "candidates" }) {
  const isStaffView = section === "staff";
  const [users, setUsers] = useState([]),
    [candidates, setCandidates] = useState([]),
    [query, setQuery] = useState(""),
    [staffQuery, setStaffQuery] = useState(""),
    [placementFilter, setPlacementFilter] = useState("all"),
    [show, setShow] = useState(false),
    [editingStaff, setEditingStaff] = useState(null),
    [deleteTarget, setDeleteTarget] = useState(null),
    [deleting, setDeleting] = useState(false),
    [deleteError, setDeleteError] = useState(""),
    [notice, setNotice] = useState(""),
    [creating, setCreating] = useState(false);
  const [data, setData] = useState({
      name: "",
      email: "",
      password: "",
      phone: "",
      permissions: { ...defaultPermissions, googleSheetScope: "today" },
    }),
    [error, setError] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const load = () =>
    Promise.all([api("/admin/users?internal=true"), api("/admin/candidate-summary")]).then(
      ([u, c]) => {
        setUsers(u);
        setCandidates(c);
      },
    );
  useRefreshEffect(() => {
    load().catch(e => setError(e.message));
  }, []);
  const visible = useMemo(
    () =>
      candidates.filter((c) => {
        const matchesQuery = `${c.name} ${c.email} ${c.phone}`
          .toLowerCase()
          .includes(query.toLowerCase());
        const placed = Boolean(c.isPlaced);
        const matchesPlacement =
          placementFilter === "all" ||
          (placementFilter === "placed" && placed) ||
          (placementFilter === "not-placed" && !placed);
        return matchesQuery && matchesPlacement;
      }),
    [candidates, query, placementFilter],
  );
  const internalUsers = useMemo(
    () =>
      users
        .filter((u) => u.role !== "user")
        .filter((u) =>
          `${u.name} ${u.email} ${u.phone || ""} ${u.role}`
            .toLowerCase()
            .includes(staffQuery.toLowerCase()),
        ),
    [users, staffQuery],
  );
  const staffTotals = useMemo(() => {
    const internal = users.filter((u) => u.role !== "user");
    return {
      total: internal.length,
      activeStaff: internal.filter((u) => u.role === "staff" && u.active).length,
      admins: internal.filter((u) => u.role === "admin").length,
      inactive: internal.filter((u) => !u.active).length,
    };
  }, [users]);
  const totals = useMemo(() => {
    const placedCount = candidates.filter((c) => c.isPlaced).length;
    return {
      candidates: candidates.length,
      placed: placedCount,
      placementRate: candidates.length
        ? Math.round((placedCount / candidates.length) * 100)
        : 0,
      interviews: candidates.reduce((n, c) => n + c.totalInterviews, 0),
      selected: candidates.reduce((n, c) => n + c.selected, 0),
      active: candidates.filter((c) => c.active).length,
    };
  }, [candidates]);

  async function create(event) {
    event.preventDefault();
    if (creating) return;
    setError("");
    if (!/^[A-Za-z\s]+$/.test(data.name.trim()))
      return setError("Please enter a valid name (letters and spaces only).");
    if (!/^\d{10}$/.test(data.phone))
      return setError("Please enter a valid 10-digit phone number.");
    try {
      setCreating(true);
      const result = await api("/admin/staff", { method: "POST", body: JSON.stringify(data) });
      if(result.welcomeEmailSent) setNotice(result.message);
      else setError(result.message);
      setShow(false);
      setData({
        name: "",
        email: "",
        password: "",
        phone: "",
        permissions: { ...defaultPermissions, googleSheetScope: "today" },
      });
      load().catch(error => setError(error.message));
    } catch (e) {
      setError(e.message);
    } finally {setCreating(false)}
  }
  async function active(id, value) {
    await api("/admin/users/" + id, {
      method: "PATCH",
      body: JSON.stringify({ active: value }),
    });
    load();
  }
  async function togglePlaced(candidate, value) {
    setError("");
    try {
      await api("/admin/users/" + candidate._id, {
        method: "PATCH",
        body: JSON.stringify({ placed: value }),
      });
      setNotice(
        value
          ? `${candidate.name} marked as placed.`
          : `${candidate.name} unmarked as placed.`,
      );
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  const isCandidateDelete = deleteTarget?.role === "user";
  const accountLabel = isCandidateDelete ? "Candidate" : "Staff";
  async function confirmDelete(event) {
    event.preventDefault();
    if(deleting) return;
    setDeleting(true); setDeleteError("");
    try {
      await api(`/admin/${isCandidateDelete ? "candidates" : "staff"}/${deleteTarget._id}`, {method:"DELETE"});
      const updateList = isCandidateDelete ? setCandidates : setUsers;
      updateList(current => current.filter(user => user._id !== deleteTarget._id));
      setNotice(`${deleteTarget.name}'s account was permanently deleted.`);
      setDeleteTarget(null);
      setError("");
    } catch(error) {setDeleteError(error.message)}
    finally {setDeleting(false)}
  }
  async function savePermissions(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/admin/users/" + editingStaff._id, {
        method: "PATCH",
        body: JSON.stringify({ permissions: editingStaff.permissions }),
      });
      setEditingStaff(null);
      load();
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    document.body.style.overflow = show || editingStaff || deleteTarget ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [show, editingStaff, deleteTarget]);

  return (
    <>
      <div className="pagehead">
        <div>
          <span className="eyebrow">
            {isStaffView ? "TEAM ACCESS" : "CANDIDATE ANALYTICS"}
          </span>
          <h1>{isStaffView ? "Staff & admin accounts" : "Candidates"}</h1>
          <p>
            {isStaffView
              ? "Manage internal staff accounts, permissions, and workspace access."
              : "Track candidate interviews, selections, and verify placed students."}
          </p>
        </div>
        <div className="users-header-actions">
          <div className="users-tabs" role="tablist" aria-label="Account sections">
            <Link
              to="/users"
              role="tab"
              aria-selected={!isStaffView}
              className={`users-tab ${!isStaffView ? "active" : ""}`}
            >
              Candidates <span className="users-tab-count">{candidates.length}</span>
            </Link>
            <Link
              to="/staff"
              role="tab"
              aria-selected={isStaffView}
              className={`users-tab ${isStaffView ? "active" : ""}`}
            >
              Staff &amp; admins <span className="users-tab-count">{staffTotals.total}</span>
            </Link>
          </div>
          {isStaffView && (
            <button className="primary" onClick={() => {setError(""); setShow(true)}}>
              <UserPlus size={18} /> Add staff
            </button>
          )}
        </div>
      </div>
      {notice && <div className="success-alert" role="status">{notice}</div>}
      {error && !show && !editingStaff && <div className="alert" role="alert">{error}</div>}
      {!isStaffView ? (
      <>
      <div className="statgrid adminstats">
        <Mini
          icon={UsersRound}
          label="Registered candidates"
          value={totals.candidates}
          color="purple"
        />
        <Mini
          icon={CalendarCheck2}
          label="Total interviews"
          value={totals.interviews}
          color="blue"
        />
        <Mini
          icon={Trophy}
          label="Placed candidates"
          value={totals.placed}
          color="green"
        />
        <Mini
          icon={Activity}
          label="Placement rate"
          value={`${totals.placementRate}%`}
          color="amber"
        />
      </div>
      <section className="panel tablepanel candidatepanel">
        <div className="panelhead" style={{ flexWrap: "wrap", gap: 12 }}>
          <div>
            <h3>Candidate performance</h3>
            <p>Mark verified students as placed to track placement rate accurately</p>
          </div>
          <div className="users-toolbar-actions">
            <div className="users-filter-pills" role="group" aria-label="Filter by placement status">
              {[
                ["all", "All"],
                ["placed", "Placed"],
                ["not-placed", "Not placed"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`users-filter-pill ${placementFilter === key ? "active" : ""}`}
                  onClick={() => setPlacementFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="users-search" aria-label="Search candidates">
              <Search size={16} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search candidates…"
              />
              {query && (
                <button type="button" className="users-search-clear" aria-label="Clear search" onClick={() => setQuery("")}>
                  <X size={12} />
                </button>
              )}
            </label>
          </div>
        </div>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Mobile</th>
                <th>Total interviews</th>
                <th>Scheduled</th>
                <th>In progress</th>
                <th>Selected</th>
                <th>Placed</th>
                <th>Last interview</th>
                <th>Question access</th>
                <th>Access</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.length ? (
                visible.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div className="person">
                        <span>{c.name.slice(0, 2).toUpperCase()}</span>
                        <div>
                          <strong>{c.name}</strong>
                          <small>{c.email}</small>
                        </div>
                      </div>
                    </td>
                    <td>{c.phone}</td>
                    <td>
                      <span className="countpill total">
                        {c.totalInterviews}
                      </span>
                    </td>
                    <td>
                      <span className="countpill">{c.scheduled}</span>
                    </td>
                    <td>
                      <span className="countpill progress">{c.inProgress}</span>
                    </td>
                    <td>
                      <span className="countpill success">{c.selected}</span>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, alignItems: "flex-start" }}>
                        <label className="toggle" title={c.isPlaced ? "Unmark as placed" : "Mark as placed"}>
                          <input
                            type="checkbox"
                            aria-label={`Mark ${c.name} as placed`}
                            checked={Boolean(c.isPlaced)}
                            onChange={(e) => togglePlaced(c, e.target.checked)}
                          />
                          <i />
                        </label>
                        {c.isPlaced && (
                          <small style={{ color: "#15803d", fontWeight: 600, fontSize: 11 }}>
                            Placed{c.placedAt ? ` · ${new Date(c.placedAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}` : ""}
                          </small>
                        )}
                      </div>
                    </td>
                    <td>
                      {c.lastInterview
                        ? new Date(c.lastInterview).toLocaleDateString(
                            "en-IN",
                            { day: "2-digit", month: "short", year: "numeric" },
                          )
                        : "No interviews yet"}
                    </td>
                    <td><label className="toggle"><input type="checkbox" aria-label={`Question access for ${c.name}`} checked={c.permissions?.questions === true} onChange={async event=>{
                        try {await api('/admin/users/'+c._id,{method:'PATCH',body:JSON.stringify({permissions:{questions:event.target.checked}})});await load()} catch(error){setError(error.message)}
                      }}/><i/></label></td>
                    <td>
                      <label className="toggle">
                        <input
                          type="checkbox"
                          checked={c.active}
                          onChange={(e) => active(c._id, e.target.checked)}
                        />
                        <i />
                      </label>
                    </td>
                    <td><button type="button" className="iconbtn danger" title="Delete candidate account" aria-label={`Delete candidate ${c.name}`} onClick={()=>{setDeleteError("");setDeleteTarget({...c,role:"user"})}}><Trash2 size={17} aria-hidden="true"/></button></td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="11" className="empty">
                    No candidates found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      </>
      ) : (
      <>
      <div className="statgrid adminstats">
        <Mini
          icon={UsersRound}
          label="Total internal"
          value={staffTotals.total}
          color="purple"
        />
        <Mini
          icon={ShieldCheck}
          label="Active staff"
          value={staffTotals.activeStaff}
          color="green"
        />
        <Mini
          icon={Settings2}
          label="Admins"
          value={staffTotals.admins}
          color="blue"
        />
        <Mini
          icon={Activity}
          label="Inactive accounts"
          value={staffTotals.inactive}
          color="amber"
        />
      </div>
      <section className="panel tablepanel staffpanel">
        <div className="panelhead">
          <div>
            <h3>Admin & staff accounts</h3>
            <p>Manage internal workspace access and permissions</p>
          </div>
          <label className="users-search" aria-label="Search staff and admins">
            <Search size={16} />
            <input
              type="search"
              value={staffQuery}
              onChange={(e) => setStaffQuery(e.target.value)}
              placeholder="Search staff & admins…"
            />
            {staffQuery && (
              <button type="button" className="users-search-clear" aria-label="Clear search" onClick={() => setStaffQuery("")}>
                <X size={12} />
              </button>
            )}
          </label>
        </div>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Phone</th>
                <th>Last login</th>
                <th>Password activity</th>
                <th>Permissions</th>
                <th>Access</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {internalUsers.length ? internalUsers
                .map((u) => {
                  const passwordDate = u.passwordResetAt || u.passwordChangedAt;
                  return (
                    <tr key={u._id}>
                      <td>
                        <div className="person">
                          <span>{u.name.slice(0, 2).toUpperCase()}</span>
                          <div>
                            <strong>{u.name}</strong>
                            <small>{u.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`role ${u.role}`}>{u.role}</span>
                      </td>
                      <td>{u.phone || "—"}</td>
                      <td>
                        {u.lastLogin
                          ? new Date(u.lastLogin).toLocaleString("en-IN")
                          : "Never"}
                      </td>
                      <td>
                        {u.role === "staff" && passwordDate ? (
                          <span className="password-activity">
                            <strong>
                              {u.passwordResetAt ? "Reset" : "Changed"}
                            </strong>
                            <small>
                              {new Date(passwordDate).toLocaleString("en-IN")}
                            </small>
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {u.role === "staff" ? (
                          <button
                            className="permission-button"
                            onClick={() =>
                              setEditingStaff({
                                ...u,
                                permissions: {
                                  ...defaultPermissions,
                                  ...u.permissions,
                                },
                              })
                            }
                          >
                            <Settings2 size={15} /> Manage{" "}
                            <span>
                              {enabledPermissionCount(u.permissions)}/
                              {totalPermissionSlots}
                            </span>
                          </button>
                        ) : (
                          <span className="admin-access">
                            <ShieldCheck size={15} /> Full access
                          </span>
                        )}
                      </td>
                      <td>
                        <label className="toggle">
                          <input
                            type="checkbox"
                            checked={u.active}
                            onChange={(e) => active(u._id, e.target.checked)}
                          />
                          <i />
                        </label>
                      </td>
                      <td>{u.role === "staff" && <button type="button" className="iconbtn danger" title="Delete staff account" aria-label={`Delete staff ${u.name}`} onClick={() => {setDeleteError(""); setDeleteTarget(u)}}><Trash2 size={17} aria-hidden="true"/></button>}</td>
                    </tr>
                  );
                }) : (
                <tr>
                  <td colSpan="8" className="empty">
                    No staff or admin accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      </>
      )}
      {deleteTarget && createPortal(
        <div className="staff-delete-backdrop" onClick={event => {if(event.target === event.currentTarget && !deleting) setDeleteTarget(null)}}>
          <form className="staff-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-staff-title" aria-describedby="delete-staff-description" aria-busy={deleting} onSubmit={confirmDelete} onKeyDown={event => {
            if(event.key === "Escape" && !deleting) {event.preventDefault(); setDeleteTarget(null)}
            if(event.key === "Tab") {
              const buttons = [...event.currentTarget.querySelectorAll("button:not(:disabled)")];
              const first = buttons[0], last = buttons.at(-1);
              if(event.shiftKey && document.activeElement === first) {event.preventDefault(); last?.focus()}
              else if(!event.shiftKey && document.activeElement === last) {event.preventDefault(); first?.focus()}
            }
          }}>
            <button type="button" className="staff-delete-close" title="Close" aria-label="Close confirmation" disabled={deleting} onClick={() => setDeleteTarget(null)}><X size={19}/></button>
            <div className="staff-delete-content">
              <span className="staff-delete-symbol"><Trash2 size={25} aria-hidden="true"/></span>
              <span className="staff-delete-eyebrow">{accountLabel.toUpperCase()} ACCOUNT</span>
              <h2 id="delete-staff-title">Delete this {accountLabel.toLowerCase()} account?</h2>
              <p id="delete-staff-description" className="staff-delete-intro">This permanently removes their account and workspace access. This action cannot be undone.</p>
              <div className="staff-delete-person"><span className="staff-delete-avatar">{deleteTarget.name.slice(0,2).toUpperCase()}</span><div><strong>{deleteTarget.name}</strong><span>{deleteTarget.email}</span></div><span className="staff-delete-role">{accountLabel}</span></div>
              <div className="staff-delete-summary">{!isCandidateDelete && <p><Trash2 size={15} aria-hidden="true"/><span>Support assignments and alerts will be removed. Pending booking requests will be rejected.</span></p>}<p><ShieldCheck size={16} aria-hidden="true"/><span>{isCandidateDelete ? "Existing interviews and their questions are retained under administrator ownership." : "Interview records and booking history will be kept."}</span></p></div>
              {deleteError && <div className="alert" role="alert">{deleteError}</div>}
            </div>
            <div className="staff-delete-footer"><button type="button" className="staff-delete-cancel" autoFocus disabled={deleting} onClick={() => setDeleteTarget(null)}>Keep account</button><button type="submit" className="staff-delete-confirm" disabled={deleting}><Trash2 size={16} aria-hidden="true"/>{deleting ? "Deleting…" : "Delete " + accountLabel.toLowerCase()}</button></div>
          </form>
        </div>, document.body
      )}
      {show && createPortal(
        <div
          className="modalback permission-modalback"
          role="presentation"
          onClick={(e) => e.target === e.currentTarget && setShow(false)}
        >
          <form
            className="modal permission-modal create-staff-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-staff-title"
            onKeyDown={(e) => { if (e.key === "Escape") setShow(false); }}
            onSubmit={create}
          >
            <button
              type="button"
              className="modalclose"
              aria-label="Close dialog"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setShow(false);
              }}
            >
              <X />
            </button>
            <div className="pm-head">
              <span className="eyebrow">NEW TEAM MEMBER</span>
              <h2 id="create-staff-title">Create staff account</h2>
              <p>Choose exactly which workspace features this staff member can use.</p>
            </div>
            <div className="pm-body">
              {error && <div className="alert">{error}</div>}
              <div className="pm-form-grid">
                <label>Full name
                  <input required pattern="[A-Za-z ]+" value={data.name} onChange={(e) => setData({ ...data, name: nameOnly(e.target.value) })} />
                </label>
                <label>Email
                  <input required type="email" value={data.email} onChange={(e) => setData({ ...data, email: e.target.value })} />
                </label>
                <label>Mobile
                  <input required inputMode="numeric" maxLength="10" value={data.phone} onChange={(e) => setData({ ...data, phone: mobileOnly(e.target.value) })} />
                </label>
                <label>Temporary password
                  <PwdInput minLength={8} value={data.password} onChange={(e) => setData({ ...data, password: e.target.value })} />
                </label>
              </div>
              <PermissionChecks value={data.permissions} set={(permissions) => setData({ ...data, permissions })} />
            </div>
            <div className="pm-footer">
              <button className="primary wide" disabled={creating}>{creating ? "Creating & sending email…" : "Create staff account"}</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
      {editingStaff && createPortal(
        <div
          className="modalback permission-modalback"
          role="presentation"
          onClick={(e) => e.target === e.currentTarget && setEditingStaff(null)}
        >
          <form
            className="modal permission-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-access-title"
            onKeyDown={(e) => { if (e.key === "Escape") setEditingStaff(null); }}
            onSubmit={savePermissions}
          >
            <button
              type="button"
              className="modalclose"
              aria-label="Close dialog"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setEditingStaff(null);
              }}
            >
              <X />
            </button>
            <div className="pm-head">
              <span className="eyebrow">STAFF ACCESS</span>
              <h2 id="staff-access-title">{editingStaff.name}</h2>
              <p>Changes apply to this staff account after saving.</p>
            </div>
            <div className="pm-body">
              {error && <div className="alert">{error}</div>}
              <PermissionChecks
                value={editingStaff.permissions}
                set={(permissions) => setEditingStaff({ ...editingStaff, permissions })}
              />
            </div>
            <div className="pm-footer">
              <button className="primary wide"><ShieldCheck size={17} /> Save permissions</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}

function Mini({ icon: Icon, label, value, color }) {
  return (
    <article className="stat">
      <span className={`icon ${color}`}>
        <Icon />
      </span>
      <div>
        <strong>{value}</strong>
        <p>{label}</p>
      </div>
    </article>
  );
}
function PermissionChecks({ value, set }) {
  return (
    <div className="permission-field">
      <span className="fieldlabel">Feature access</span>
      <div className="permission-grid">
        {permissionOptions.map(([key, label, description]) => (
          <label className={value[key] !== false ? "selected" : ""} key={key}>
            <input
              type="checkbox"
              checked={value[key] !== false}
              onChange={(event) =>
                set({ ...value, [key]: event.target.checked })
              }
            />
            <i>{value[key] !== false && <CheckCircle2 />}</i>
            <span>
              <strong>{label}</strong>
              <small>{description}</small>
            </span>
          </label>
        ))}
      </div>
      {value.googleSheet !== false && (
        <label className="sheet-scope">
          Google Sheet visibility
          <select
            value={value.googleSheetScope || "today"}
            onChange={(event) =>
              set({ ...value, googleSheetScope: event.target.value })
            }
          >
            <option value="today">Today's responses only</option>
            <option value="all">All responses</option>
          </select>
        </label>
      )}
    </div>
  );
}
