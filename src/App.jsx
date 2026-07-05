import { useState, useEffect, useCallback } from "react";
import {
  Building2, CalendarClock, Bus, Palmtree, Hotel, CalendarOff, Wallet,
  ChevronLeft, ChevronRight, Lock, LogOut, Bell, Users, Settings2,
  ArrowLeft, Plus, Trash2, Check, X, Gauge, Car, ClipboardCheck, PieChart
} from "lucide-react";
import { storage } from "./firebase";

/* ---------------------------------------------------------------
   AutoGear · Daily Allowance & Travel Claim App
   Data lives in Firebase Firestore — shared across all devices/users.
--------------------------------------------------------------- */

const CATEGORIES = ["A", "A+", "B", "C"];

const DEFAULT_ELIGIBILITY = {
  A:   { hq: 325, conveyance: 325, fourWheelerKm: 0, twoWheelerKm: 4, lodging: 600, boarding: 400 },
  "A+":{ hq: 325, conveyance: 325, fourWheelerKm: 0, twoWheelerKm: 4, lodging: 700, boarding: 400 },
  B:   { hq: 300, conveyance: 300, fourWheelerKm: 0, twoWheelerKm: 4, lodging: 500, boarding: 400 },
  C:   { hq: 275, conveyance: 275, fourWheelerKm: 0, twoWheelerKm: 4, lodging: 500, boarding: 400 },
};

const DEFAULT_EMPLOYEES = [
  { employee_code: "ADMIN", name: "Administrator", password: "admin123", category: null, isAdmin: true, isApprover: false, reports_to: null, active: true },
];

const CLAIM_TYPES = [
  { key: "HQ_WORKING", label: "HQ Working", icon: Building2 },
  { key: "WEEK_OFF", label: "Week Off", icon: CalendarClock },
  { key: "SAME_DAY_RETURN", label: "Same Day Return", icon: Bus },
  { key: "HOLIDAY", label: "Holiday", icon: Palmtree },
  { key: "NIGHT_STAY", label: "Night Stay", icon: Hotel },
  { key: "LEAVE", label: "Leave", icon: CalendarOff },
  { key: "MISC", label: "Misc Expenses", icon: Wallet },
];

const TYPE_LABEL = Object.fromEntries(CLAIM_TYPES.map(t => [t.key, t.label]));

const todayStr = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => {
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};
const addDays = (dateStr, n) => {
  const dt = new Date(dateStr + "T00:00:00");
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().slice(0, 10);
};
const daysBetween = (from, to) => {
  const a = new Date(from + "T00:00:00");
  const b = new Date(to + "T00:00:00");
  return Math.max(1, Math.round((b - a) / 86400000) + 1);
};
const genId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const money = (n) => (Number(n) || 0).toFixed(2);

/* ---------------- storage helpers (Firebase-backed) ---------------- */
async function loadKey(key, fallback) {
  try {
    const res = await storage.get(key);
    if (res && res.value != null) return JSON.parse(res.value);
    return fallback;
  } catch {
    return fallback;
  }
}
async function saveKey(key, value) {
  try {
    const res = await storage.set(key, JSON.stringify(value));
    return !!res;
  } catch {
    return false;
  }
}

/* ================= Shared UI bits ================= */

function Toast({ msg, type, onClose }) {
  if (!msg) return null;
  return (
    <div className={`toast toast-${type}`} onClick={onClose}>
      {msg}
    </div>
  );
}

function TopBar({ title, onBack, right }) {
  return (
    <div className="topbar">
      {onBack ? (
        <button className="iconbtn" onClick={onBack} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
      ) : <div style={{ width: 36 }} />}
      <div className="topbar-title">{title}</div>
      <div>{right}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}

function Odometer({ value, small }) {
  return <span className={`odometer ${small ? "odometer-sm" : ""}`}>₹{money(value)}</span>;
}

function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{status}</span>;
}

/* ================= Login ================= */

function LoginScreen({ employees, onLogin }) {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  const submit = () => {
    const emp = employees.find(
      (e2) => e2.employee_code.toLowerCase() === id.trim().toLowerCase() && e2.active !== false
    );
    if (!emp || emp.password !== pw) {
      setErr("Invalid User ID or Password.");
      return;
    }
    setErr("");
    onLogin(emp);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") submit();
  };

  return (
    <div className="login-wrap">
      <div className="login-hero">
        <div className="brand-mark">
          <Gauge size={30} />
        </div>
        <h1>AutoGear</h1>
        <p>Daily Allowance & Travel Claims</p>
      </div>
      <div className="card login-card">
        <Field label="User ID">
          <input className="input" value={id} onChange={(e) => setId(e.target.value)} onKeyDown={onKeyDown} placeholder="e.g. ADMIN" autoFocus />
        </Field>
        <Field label="Password">
          <input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={onKeyDown} placeholder="••••••••" />
        </Field>
        {err && <div className="form-error">{err}</div>}
        <button className="btn btn-primary btn-block" type="button" onClick={submit}>Sign In</button>
        <div className="login-hint">First time? Use <b>ADMIN</b> / <b>admin123</b></div>
      </div>
    </div>
  );
}

/* ================= Dashboard ================= */

function Dashboard({ user, claims, onNavigate, onLogout }) {
  const pendingForApprover = user.isApprover
    ? claims.filter((c) => c.status === "pending" && c.approver_code === user.employee_code).length
    : 0;

  const tiles = user.isAdmin
    ? [
        { key: "manage-employees", label: "Manage Employees", icon: Users },
        { key: "manage-eligibility", label: "Manage Rates", icon: Settings2 },
      ]
    : [
        { key: "create", label: "Create Allowance", icon: Building2 },
        { key: "tracker", label: "Allowance Tracker", icon: PieChart },
        ...(user.isApprover ? [{ key: "approve", label: "Approve Allowance", icon: ClipboardCheck, badge: pendingForApprover }] : []),
        { key: "eligibility", label: "Allowance Eligibility", icon: Wallet },
      ];

  return (
    <div>
      <div className="topbar topbar-hero">
        <div className="brand-mark small"><Gauge size={18} /></div>
        <div className="topbar-title">AutoGear</div>
        <button className="iconbtn" aria-label="Notifications"><Bell size={19} /></button>
      </div>
      <div className="page-pad">
        <div className="welcome-block">
          <div className="welcome-code">Employee Code: {user.employee_code}</div>
          <div className="welcome-name">Welcome, {user.name}</div>
        </div>
        <div className="tile-grid">
          {tiles.map((t) => (
            <button key={t.key} className="tile" onClick={() => onNavigate(t.key)}>
              {t.badge > 0 && <span className="tile-badge">{t.badge}</span>}
              <t.icon size={26} />
              <span>{t.label}</span>
            </button>
          ))}
          <button className="tile" onClick={() => onNavigate("password")}>
            <Lock size={26} />
            <span>Change Password</span>
          </button>
          <button className="tile tile-danger" onClick={onLogout}>
            <LogOut size={26} />
            <span>Log Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= Create Allowance : type picker ================= */

function CreateAllowanceMenu({ user, claims, onBack, onPick }) {
  const [date, setDate] = useState(todayStr());
  const existing = claims.find((c) => c.employee_code === user.employee_code && c.date === date && c.claim_type !== "NIGHT_STAY");
  const nightStayCovering = claims.find(
    (c) => c.employee_code === user.employee_code && c.claim_type === "NIGHT_STAY" && c.from_date <= date && c.to_date >= date
  );
  const already = existing || nightStayCovering;

  return (
    <div>
      <TopBar title="Create Allowance" onBack={onBack} />
      <div className="page-pad">
        <div className="card date-nav">
          <button className="iconbtn" onClick={() => setDate((d) => addDays(d, -1))}><ChevronLeft size={20} /></button>
          <div className="date-nav-mid">
            <input type="date" className="input date-input" value={date} onChange={(e) => setDate(e.target.value)} />
            <div className={`status-line ${already ? "status-done" : "status-pending"}`}>
              {already ? `Already submitted · ${TYPE_LABEL[already.claim_type]}` : "Yet to Submit."}
            </div>
          </div>
          <button className="iconbtn" onClick={() => setDate((d) => addDays(d, 1))}><ChevronRight size={20} /></button>
        </div>

        <div className="tile-grid">
          {CLAIM_TYPES.map((t) => (
            <button key={t.key} className="tile" onClick={() => onPick(t.key, date)}>
              <t.icon size={26} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================= Forms ================= */

function SaveButtons({ onSave, saving, simple }) {
  if (simple) {
    return (
      <div className="save-row">
        <button className="btn btn-primary btn-block" disabled={saving} onClick={() => onSave(true)}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    );
  }
  return (
    <div className="save-row two">
      <button className="btn btn-success" disabled={saving} onClick={() => onSave(true)}>Save with Bills</button>
      <button className="btn btn-outline" disabled={saving} onClick={() => onSave(false)}>Save without Bills</button>
    </div>
  );
}

function HQWorkingForm({ user, eligibility, date, onSave, onBack }) {
  const rate = eligibility[user.category]?.hq ?? 0;
  const [beat, setBeat] = useState("");
  const [amount, setAmount] = useState(rate);
  const [miscAmt, setMiscAmt] = useState("");
  const [miscRemark, setMiscRemark] = useState("");
  const [saving, setSaving] = useState(false);

  const total = (Number(amount) || 0) + (Number(miscAmt) || 0);

  const save = async (hasBills) => {
    setSaving(true);
    await onSave({
      claim_type: "HQ_WORKING",
      date,
      total_amount: total,
      has_bills: hasBills,
      details: { beat, amount: Number(amount) || 0, misc_amount: Number(miscAmt) || 0, misc_remark: miscRemark },
    });
    setSaving(false);
  };

  return (
    <div>
      <TopBar title="Create HQ Allowance" onBack={onBack} />
      <div className="page-pad form-pad">
        <div className="card">
          <div className="kv"><span>Date</span><b>{fmtDate(date)}</b></div>
          <Field label="Location / Beat">
            <input className="input" value={beat} onChange={(e) => setBeat(e.target.value)} placeholder="Enter location or beat" />
          </Field>
        </div>
        <div className="card accent-card">
          <div className="grid-2">
            <div>
              <div className="field-label">Eligibility</div>
              <Odometer value={rate} />
            </div>
            <Field label="Amount">
              <input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
          </div>
        </div>
        <div className="card accent-card">
          <div className="field-label" style={{ marginBottom: 8 }}>Miscellaneous</div>
          <Field label="Amount">
            <input className="input" type="number" value={miscAmt} onChange={(e) => setMiscAmt(e.target.value)} placeholder="0" />
          </Field>
          <Field label="Remarks">
            <input className="input" value={miscRemark} onChange={(e) => setMiscRemark(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <div className="total-strip">Total <Odometer value={total} /></div>
        <SaveButtons onSave={save} saving={saving} />
      </div>
    </div>
  );
}

function TravelBlock({ label, ownVehicle, setOwnVehicle, mode, setMode, amount, setAmount, km, setKm, rate }) {
  return (
    <div className="travel-block">
      <div className="field-label">{label}</div>
      <div className="toggle-row">
        <span>Travel by own vehicle?</span>
        <label className="switch">
          <input type="checkbox" checked={ownVehicle} onChange={(e) => setOwnVehicle(e.target.checked)} />
          <span className="slider" />
        </label>
      </div>
      {ownVehicle ? (
        <Field label={`KM travelled (₹${rate}/km)`}>
          <input className="input" type="number" value={km} onChange={(e) => setKm(e.target.value)} placeholder="0" />
        </Field>
      ) : (
        <>
          <div className="mode-row">
            {["Taxi", "Bus", "Train", "Flight"].map((m) => (
              <button type="button" key={m} className={`mode-chip ${mode === m ? "mode-chip-active" : ""}`} onClick={() => setMode(m)}>
                {m}
              </button>
            ))}
          </div>
          <Field label="Amount">
            <input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </Field>
        </>
      )}
    </div>
  );
}

function SameDayReturnForm({ user, eligibility, date, onSave, onBack }) {
  const elig = eligibility[user.category] || {};
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [dealer, setDealer] = useState("");
  const [area, setArea] = useState("");
  const [others, setOthers] = useState("");
  const [boarding, setBoarding] = useState("");
  const [ownVehicle, setOwnVehicle] = useState(false);
  const [mode, setMode] = useState("Taxi");
  const [travelAmt, setTravelAmt] = useState("");
  const [km, setKm] = useState("");
  const [localConv, setLocalConv] = useState(elig.conveyance || 0);
  const [miscAmt, setMiscAmt] = useState("");
  const [miscRemark, setMiscRemark] = useState("");
  const [saving, setSaving] = useState(false);

  const kmRate = elig.twoWheelerKm || 0;
  const travelTotal = ownVehicle ? (Number(km) || 0) * kmRate : (Number(travelAmt) || 0);
  const total = (Number(boarding) || 0) + travelTotal + (Number(localConv) || 0) + (Number(miscAmt) || 0);

  const save = async (hasBills) => {
    setSaving(true);
    await onSave({
      claim_type: "SAME_DAY_RETURN",
      date,
      total_amount: total,
      has_bills: hasBills,
      details: {
        state, city, dealer, area, others,
        boarding_amount: Number(boarding) || 0,
        own_vehicle: ownVehicle, mode, km: Number(km) || 0,
        travel_amount: travelTotal,
        local_conveyance: Number(localConv) || 0,
        misc_amount: Number(miscAmt) || 0, misc_remark: miscRemark,
      },
    });
    setSaving(false);
  };

  return (
    <div>
      <TopBar title="Create Same Day Return" onBack={onBack} />
      <div className="page-pad form-pad">
        <div className="card">
          <div className="kv"><span>Date</span><b>{fmtDate(date)}</b></div>
          <div className="grid-2">
            <Field label="State"><input className="input" value={state} onChange={(e) => setState(e.target.value)} /></Field>
            <Field label="City"><input className="input" value={city} onChange={(e) => setCity(e.target.value)} /></Field>
          </div>
          <Field label="Dealer / Client Name"><input className="input" value={dealer} onChange={(e) => setDealer(e.target.value)} /></Field>
          <Field label="Area Visited"><input className="input" value={area} onChange={(e) => setArea(e.target.value)} /></Field>
          <Field label="Others"><input className="input" value={others} onChange={(e) => setOthers(e.target.value)} placeholder="Optional" /></Field>
        </div>

        <div className="card accent-card">
          <Field label="Boarding Amount">
            <input className="input" type="number" value={boarding} onChange={(e) => setBoarding(e.target.value)} placeholder="0" />
          </Field>
        </div>

        <div className="card accent-card">
          <TravelBlock label="Travel" ownVehicle={ownVehicle} setOwnVehicle={setOwnVehicle} mode={mode} setMode={setMode}
            amount={travelAmt} setAmount={setTravelAmt} km={km} setKm={setKm} rate={kmRate} />
          <Field label="Local Conveyance">
            <input className="input" type="number" value={localConv} onChange={(e) => setLocalConv(e.target.value)} />
          </Field>
        </div>

        <div className="card accent-card">
          <div className="field-label" style={{ marginBottom: 8 }}>Miscellaneous</div>
          <Field label="Amount"><input className="input" type="number" value={miscAmt} onChange={(e) => setMiscAmt(e.target.value)} placeholder="0" /></Field>
          <Field label="Remarks"><input className="input" value={miscRemark} onChange={(e) => setMiscRemark(e.target.value)} placeholder="Optional" /></Field>
        </div>

        <div className="total-strip">Total <Odometer value={total} /></div>
        <SaveButtons onSave={save} saving={saving} />
      </div>
    </div>
  );
}

function NightStayForm({ user, eligibility, date, onSave, onBack }) {
  const elig = eligibility[user.category] || {};
  const [fromDate, setFromDate] = useState(date);
  const [toDate, setToDate] = useState(date);
  const [state, setState] = useState("");
  const [city, setCity] = useState("");

  const [depOwn, setDepOwn] = useState(false);
  const [depMode, setDepMode] = useState("Taxi");
  const [depAmt, setDepAmt] = useState("");
  const [depKm, setDepKm] = useState("");

  const [arrOwn, setArrOwn] = useState(false);
  const [arrMode, setArrMode] = useState("Taxi");
  const [arrAmt, setArrAmt] = useState("");
  const [arrKm, setArrKm] = useState("");

  const nights = daysBetween(fromDate, toDate);
  const [boarding, setBoarding] = useState(elig.boarding * nights || 0);
  const [lodging, setLodging] = useState(elig.lodging * nights || 0);
  const [miscAmt, setMiscAmt] = useState("");
  const [miscRemark, setMiscRemark] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBoarding((elig.boarding || 0) * nights);
    setLodging((elig.lodging || 0) * nights);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nights]);

  const kmRate = elig.twoWheelerKm || 0;
  const depTotal = depOwn ? (Number(depKm) || 0) * kmRate : (Number(depAmt) || 0);
  const arrTotal = arrOwn ? (Number(arrKm) || 0) * kmRate : (Number(arrAmt) || 0);
  const total = depTotal + arrTotal + (Number(boarding) || 0) + (Number(lodging) || 0) + (Number(miscAmt) || 0);

  const save = async (hasBills) => {
    setSaving(true);
    await onSave({
      claim_type: "NIGHT_STAY",
      date: fromDate,
      from_date: fromDate,
      to_date: toDate,
      total_amount: total,
      has_bills: hasBills,
      details: {
        state, city, nights,
        departure: { own_vehicle: depOwn, mode: depMode, km: Number(depKm) || 0, amount: depTotal },
        arrival: { own_vehicle: arrOwn, mode: arrMode, km: Number(arrKm) || 0, amount: arrTotal },
        boarding_amount: Number(boarding) || 0,
        lodging_amount: Number(lodging) || 0,
        misc_amount: Number(miscAmt) || 0, misc_remark: miscRemark,
      },
    });
    setSaving(false);
  };

  return (
    <div>
      <TopBar title="Create Night Stay (Outstation)" onBack={onBack} />
      <div className="page-pad form-pad">
        <div className="card">
          <div className="grid-2">
            <Field label="From"><input className="input" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} /></Field>
            <Field label="To"><input className="input" type="date" value={toDate} onChange={(e) => { setToDate(e.target.value); }} /></Field>
          </div>
          <div className="kv"><span>Number of Nights</span><b>{nights}</b></div>
          <div className="grid-2">
            <Field label="State"><input className="input" value={state} onChange={(e) => setState(e.target.value)} /></Field>
            <Field label="City"><input className="input" value={city} onChange={(e) => setCity(e.target.value)} /></Field>
          </div>
        </div>

        <div className="card accent-card">
          <TravelBlock label="Departure" ownVehicle={depOwn} setOwnVehicle={setDepOwn} mode={depMode} setMode={setDepMode}
            amount={depAmt} setAmount={setDepAmt} km={depKm} setKm={setDepKm} rate={kmRate} />
        </div>
        <div className="card accent-card">
          <TravelBlock label="Arrival" ownVehicle={arrOwn} setOwnVehicle={setArrOwn} mode={arrMode} setMode={setArrMode}
            amount={arrAmt} setAmount={setArrAmt} km={arrKm} setKm={setArrKm} rate={kmRate} />
        </div>

        <div className="card accent-card">
          <div className="grid-2">
            <Field label={`Boarding (₹${elig.boarding || 0}/night)`}>
              <input className="input" type="number" value={boarding} onChange={(e) => setBoarding(e.target.value)} />
            </Field>
            <Field label={`Lodging (₹${elig.lodging || 0}/night)`}>
              <input className="input" type="number" value={lodging} onChange={(e) => setLodging(e.target.value)} />
            </Field>
          </div>
        </div>

        <div className="card accent-card">
          <div className="field-label" style={{ marginBottom: 8 }}>Miscellaneous</div>
          <Field label="Amount"><input className="input" type="number" value={miscAmt} onChange={(e) => setMiscAmt(e.target.value)} placeholder="0" /></Field>
          <Field label="Remarks"><input className="input" value={miscRemark} onChange={(e) => setMiscRemark(e.target.value)} placeholder="Optional" /></Field>
        </div>

        <div className="total-strip">Total <Odometer value={total} /></div>
        <SaveButtons onSave={save} saving={saving} />
      </div>
    </div>
  );
}

function SimpleDayForm({ typeKey, date, onSave, onBack }) {
  const [remark, setRemark] = useState("");
  const [saving, setSaving] = useState(false);
  const label = TYPE_LABEL[typeKey];

  const save = async () => {
    setSaving(true);
    await onSave({ claim_type: typeKey, date, total_amount: 0, has_bills: false, details: { remark } });
    setSaving(false);
  };

  return (
    <div>
      <TopBar title={`Create ${label}`} onBack={onBack} />
      <div className="page-pad form-pad">
        <div className="card">
          <div className="kv"><span>Date</span><b>{fmtDate(date)}</b></div>
          <Field label="Remarks">
            <input className="input" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <SaveButtons onSave={save} saving={saving} simple />
      </div>
    </div>
  );
}

function MiscForm({ date, onSave, onBack }) {
  const [amount, setAmount] = useState("");
  const [remark, setRemark] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async (hasBills) => {
    setSaving(true);
    await onSave({ claim_type: "MISC", date, total_amount: Number(amount) || 0, has_bills: hasBills, details: { remark } });
    setSaving(false);
  };

  return (
    <div>
      <TopBar title="Create Misc Expenses" onBack={onBack} />
      <div className="page-pad form-pad">
        <div className="card">
          <div className="kv"><span>Date</span><b>{fmtDate(date)}</b></div>
          <Field label="Amount"><input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" /></Field>
          <Field label="Remarks"><input className="input" value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="What is this expense for?" /></Field>
        </div>
        <SaveButtons onSave={save} saving={saving} />
      </div>
    </div>
  );
}

/* ================= Allowance Tracker ================= */

function AllowanceTracker({ user, claims, onBack }) {
  const [mode, setMode] = useState("details");
  const monthsAvailable = (() => {
    const set = new Set(claims.filter((c) => c.employee_code === user.employee_code).map((c) => c.date.slice(0, 7)));
    set.add(todayStr().slice(0, 7));
    return [...set].sort().reverse();
  })();
  const [month, setMonth] = useState(monthsAvailable[0]);

  const mine = claims
    .filter((c) => c.employee_code === user.employee_code && c.date.slice(0, 7) === month)
    .sort((a, b) => a.date.localeCompare(b.date));

  const summary = {};
  let totalAmt = 0, totalDays = 0;
  mine.forEach((c) => {
    const label = TYPE_LABEL[c.claim_type];
    if (!summary[label]) summary[label] = { days: 0, amount: 0 };
    summary[label].days += 1;
    summary[label].amount += c.total_amount;
    totalAmt += c.total_amount;
    totalDays += 1;
  });

  return (
    <div>
      <TopBar title="Allowance Tracker" onBack={onBack} />
      <div className="page-pad">
        <div className="tabs">
          <button className={`tab ${mode === "details" ? "tab-active" : ""}`} onClick={() => setMode("details")}>Details</button>
          <button className={`tab ${mode === "summary" ? "tab-active" : ""}`} onClick={() => setMode("summary")}>Summary</button>
        </div>
        <select className="input" value={month} onChange={(e) => setMonth(e.target.value)} style={{ marginBottom: 16 }}>
          {monthsAvailable.map((m) => (
            <option key={m} value={m}>
              {new Date(m + "-01").toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
            </option>
          ))}
        </select>

        {mode === "details" ? (
          mine.length === 0 ? (
            <div className="empty-state">No claims submitted this month yet.</div>
          ) : (
            <div className="list-stack">
              {mine.map((c) => (
                <div className="card claim-row" key={c.id}>
                  <div className="claim-date">
                    <div className="claim-date-day">{new Date(c.date + "T00:00:00").getDate()}</div>
                    <div className="claim-date-mon">{new Date(c.date + "T00:00:00").toLocaleDateString("en-GB", { month: "short" })}</div>
                  </div>
                  <div className="claim-mid">
                    <Odometer value={c.total_amount} small />
                    <div className="claim-type">{TYPE_LABEL[c.claim_type]}</div>
                    <StatusBadge status={c.status} />
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="card" style={{ overflowX: "auto" }}>
            <table className="table">
              <thead><tr><th>Type</th><th>Days</th><th>Amount</th></tr></thead>
              <tbody>
                {Object.entries(summary).map(([label, v]) => (
                  <tr key={label}><td>{label}</td><td>{v.days}</td><td>{money(v.amount)}</td></tr>
                ))}
                <tr className="table-total"><td>Total</td><td>{totalDays}</td><td>{money(totalAmt)}</td></tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= Approve Allowance ================= */

function ApproveAllowance({ user, employees, claims, onDecide, onBack }) {
  const [filter, setFilter] = useState("pending");
  const nameOf = (code) => employees.find((e) => e.employee_code === code)?.name || code;

  const mine = claims
    .filter((c) => c.approver_code === user.employee_code)
    .filter((c) => (filter === "all" ? true : c.status === filter))
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <TopBar title="Approve Allowance" onBack={onBack} />
      <div className="page-pad">
        <div className="tabs">
          {["pending", "approved", "rejected", "all"].map((f) => (
            <button key={f} className={`tab ${filter === f ? "tab-active" : ""}`} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        {mine.length === 0 ? (
          <div className="empty-state">No {filter !== "all" ? filter : ""} claims.</div>
        ) : (
          <div className="list-stack">
            {mine.map((c) => (
              <div className="card approve-row" key={c.id}>
                <div className="approve-top">
                  <div>
                    <div className="claim-type">{nameOf(c.employee_code)} · {c.employee_code}</div>
                    <div className="muted">{TYPE_LABEL[c.claim_type]} · {fmtDate(c.date)}{c.has_bills ? " · with bills" : ""}</div>
                  </div>
                  <Odometer value={c.total_amount} small />
                </div>
                {c.status === "pending" ? (
                  <div className="approve-actions">
                    <button className="btn btn-success btn-sm" onClick={() => onDecide(c.id, "approved")}><Check size={16} /> Approve</button>
                    <button className="btn btn-danger btn-sm" onClick={() => onDecide(c.id, "rejected")}><X size={16} /> Reject</button>
                  </div>
                ) : (
                  <StatusBadge status={c.status} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= Allowance Eligibility ================= */

function AllowanceEligibility({ user, eligibility, onBack }) {
  const elig = eligibility[user.category] || {};
  return (
    <div>
      <TopBar title="Your Eligibility" onBack={onBack} />
      <div className="page-pad">
        <div className="card" style={{ overflowX: "auto" }}>
          <div className="field-label" style={{ marginBottom: 8 }}>Category {user.category}</div>
          <table className="table">
            <tbody>
              <tr><td>HQ Allowance</td><td>{money(elig.hq)}</td></tr>
              <tr><td>Conveyance Allowance</td><td>{money(elig.conveyance)}</td></tr>
              <tr><td>Four Wheeler / km</td><td>{money(elig.fourWheelerKm)}</td></tr>
              <tr><td>Two Wheeler / km</td><td>{money(elig.twoWheelerKm)}</td></tr>
              <tr><td>Lodging (per night)</td><td>{money(elig.lodging)}</td></tr>
              <tr><td>Boarding (per night)</td><td>{money(elig.boarding)}</td></tr>
            </tbody>
          </table>
        </div>

        <div className="field-label" style={{ margin: "18px 4px 8px" }}>All Categories (reference)</div>
        <div className="card" style={{ overflowX: "auto" }}>
          <table className="table">
            <thead><tr><th>Category</th><th>Lodging</th><th>Boarding</th></tr></thead>
            <tbody>
              {CATEGORIES.map((c) => (
                <tr key={c}><td>{c}</td><td>{money(eligibility[c]?.lodging)}</td><td>{money(eligibility[c]?.boarding)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ================= Admin: Manage Employees ================= */

function EmployeeEditRow({ emp, approvers, onSave, onCancel }) {
  const [category, setCategory] = useState(emp.category || "A");
  const [isApprover, setIsApprover] = useState(!!emp.isApprover);
  const [reportsTo, setReportsTo] = useState(emp.reports_to || "");

  const save = () => {
    onSave({ ...emp, category, isApprover, reports_to: reportsTo || null });
  };

  return (
    <div className="card accent-card">
      <div className="field-label" style={{ marginBottom: 8 }}>Editing {emp.name} ({emp.employee_code})</div>
      <Field label="Category">
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <div className="toggle-row">
        <span>Can approve claims?</span>
        <label className="switch">
          <input type="checkbox" checked={isApprover} onChange={(e) => setIsApprover(e.target.checked)} />
          <span className="slider" />
        </label>
      </div>
      <Field label="Reports To (approver)">
        <select className="input" value={reportsTo} onChange={(e) => setReportsTo(e.target.value)}>
          <option value="">— None —</option>
          {approvers.filter((a) => a.employee_code !== emp.employee_code).map((a) => (
            <option key={a.employee_code} value={a.employee_code}>{a.name} ({a.employee_code})</option>
          ))}
        </select>
      </Field>
      <div className="approve-actions">
        <button className="btn btn-primary btn-sm" onClick={save}>Save Changes</button>
        <button className="btn btn-outline btn-sm" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function ManageEmployees({ employees, onSave, onBack, notify }) {
  const [list, setList] = useState(employees);
  const [form, setForm] = useState({ employee_code: "", name: "", password: "", category: "A", isApprover: false, reports_to: "" });
  const [editingCode, setEditingCode] = useState(null);
  const approvers = list.filter((e) => e.isApprover);

  const addEmployee = () => {
    if (!form.employee_code || !form.name || !form.password) {
      notify("Employee code, name and password are required.", "error");
      return;
    }
    if (list.some((e) => e.employee_code.toLowerCase() === form.employee_code.toLowerCase())) {
      notify("This employee code already exists.", "error");
      return;
    }
    const next = [...list, { ...form, isAdmin: false, active: true, reports_to: form.reports_to || null }];
    setList(next);
    onSave(next);
    setForm({ employee_code: "", name: "", password: "", category: "A", isApprover: false, reports_to: "" });
    notify("Employee added.", "success");
  };

  const toggleActive = (code) => {
    const next = list.map((e) => (e.employee_code === code ? { ...e, active: !e.active } : e));
    setList(next);
    onSave(next);
  };

  const remove = (code) => {
    const next = list.filter((e) => e.employee_code !== code);
    setList(next);
    onSave(next);
  };

  const saveEdit = (updated) => {
    const next = list.map((e) => (e.employee_code === updated.employee_code ? updated : e));
    setList(next);
    onSave(next);
    setEditingCode(null);
    notify("Employee updated.", "success");
  };

  return (
    <div>
      <TopBar title="Manage Employees" onBack={onBack} />
      <div className="page-pad form-pad">
        <div className="card accent-card">
          <div className="field-label" style={{ marginBottom: 8 }}>Add New Employee</div>
          <div className="grid-2">
            <Field label="Employee Code"><input className="input" value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} /></Field>
            <Field label="Full Name"><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          </div>
          <div className="grid-2">
            <Field label="Password"><input className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            <Field label="Category">
              <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <div className="toggle-row">
            <span>Can approve claims?</span>
            <label className="switch">
              <input type="checkbox" checked={form.isApprover} onChange={(e) => setForm({ ...form, isApprover: e.target.checked })} />
              <span className="slider" />
            </label>
          </div>
          <Field label="Reports To (approver)">
            <select className="input" value={form.reports_to} onChange={(e) => setForm({ ...form, reports_to: e.target.value })}>
              <option value="">— None —</option>
              {approvers.map((a) => <option key={a.employee_code} value={a.employee_code}>{a.name} ({a.employee_code})</option>)}
            </select>
          </Field>
          <button className="btn btn-primary btn-block" onClick={addEmployee}><Plus size={16} /> Add Employee</button>
        </div>

        <div className="field-label" style={{ margin: "18px 4px 8px" }}>Existing Employees</div>
        <div className="list-stack">
          {list.map((e) =>
            editingCode === e.employee_code ? (
              <EmployeeEditRow key={e.employee_code} emp={e} approvers={approvers} onSave={saveEdit} onCancel={() => setEditingCode(null)} />
            ) : (
              <div className="card emp-row" key={e.employee_code}>
                <div>
                  <div className="claim-type">{e.name} {e.isAdmin && <span className="badge badge-approved">admin</span>}</div>
                  <div className="muted">{e.employee_code} {e.category ? `· Cat ${e.category}` : ""} {e.isApprover ? "· Approver" : ""} {e.reports_to ? `· reports to ${e.reports_to}` : ""} {e.active === false ? "· inactive" : ""}</div>
                </div>
                {!e.isAdmin && (
                  <div className="approve-actions">
                    <button className="btn btn-outline btn-sm" onClick={() => setEditingCode(e.employee_code)}>Edit</button>
                    <button className="btn btn-outline btn-sm" onClick={() => toggleActive(e.employee_code)}>{e.active === false ? "Activate" : "Deactivate"}</button>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(e.employee_code)}><Trash2 size={15} /></button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= Admin: Manage Eligibility ================= */

function ManageEligibility({ eligibility, onSave, onBack, notify }) {
  const [rates, setRates] = useState(eligibility);

  const update = (cat, field, val) => {
    setRates({ ...rates, [cat]: { ...rates[cat], [field]: Number(val) || 0 } });
  };

  const save = () => {
    onSave(rates);
    notify("Rates updated.", "success");
  };

  return (
    <div>
      <TopBar title="Manage Rates" onBack={onBack} />
      <div className="page-pad form-pad">
        {CATEGORIES.map((cat) => (
          <div className="card accent-card" key={cat}>
            <div className="field-label" style={{ marginBottom: 8 }}>Category {cat}</div>
            <div className="grid-2">
              <Field label="HQ Allowance"><input className="input" type="number" value={rates[cat]?.hq ?? 0} onChange={(e) => update(cat, "hq", e.target.value)} /></Field>
              <Field label="Conveyance Allowance"><input className="input" type="number" value={rates[cat]?.conveyance ?? 0} onChange={(e) => update(cat, "conveyance", e.target.value)} /></Field>
            </div>
            <div className="grid-2">
              <Field label="Two Wheeler / km"><input className="input" type="number" value={rates[cat]?.twoWheelerKm ?? 0} onChange={(e) => update(cat, "twoWheelerKm", e.target.value)} /></Field>
              <Field label="Four Wheeler / km"><input className="input" type="number" value={rates[cat]?.fourWheelerKm ?? 0} onChange={(e) => update(cat, "fourWheelerKm", e.target.value)} /></Field>
            </div>
            <div className="grid-2">
              <Field label="Lodging / night"><input className="input" type="number" value={rates[cat]?.lodging ?? 0} onChange={(e) => update(cat, "lodging", e.target.value)} /></Field>
              <Field label="Boarding / night"><input className="input" type="number" value={rates[cat]?.boarding ?? 0} onChange={(e) => update(cat, "boarding", e.target.value)} /></Field>
            </div>
          </div>
        ))}
        <button className="btn btn-primary btn-block" onClick={save}>Save Rates</button>
      </div>
    </div>
  );
}

/* ================= Change Password ================= */

function ChangePassword({ user, onSave, onBack, notify }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  const submit = () => {
    if (cur !== user.password) return notify("Current password is incorrect.", "error");
    if (next.length < 4) return notify("New password must be at least 4 characters.", "error");
    if (next !== confirm) return notify("New password and confirmation do not match.", "error");
    onSave(next);
    notify("Password updated.", "success");
  };

  return (
    <div>
      <TopBar title="Change Password" onBack={onBack} />
      <div className="page-pad form-pad">
        <div className="card">
          <Field label="Current Password"><input className="input" type="password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
          <Field label="New Password"><input className="input" type="password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
          <Field label="Confirm New Password"><input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        </div>
        <button className="btn btn-primary btn-block" onClick={submit}>Update Password</button>
      </div>
    </div>
  );
}

/* ================= Root App ================= */

export default function App() {
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState(DEFAULT_EMPLOYEES);
  const [eligibility, setEligibility] = useState(DEFAULT_ELIGIBILITY);
  const [claims, setClaims] = useState([]);
  const [user, setUser] = useState(null);
  const [screen, setScreen] = useState("dashboard");
  const [pending, setPending] = useState(null); // { typeKey, date }
  const [toast, setToast] = useState({ msg: "", type: "success" });

  const notify = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: "", type }), 2600);
  };

  useEffect(() => {
    const blurNumberOnWheel = () => {
      const el = document.activeElement;
      if (el && el.tagName === "INPUT" && el.type === "number") el.blur();
    };
    const selectOnFocus = (e) => {
      if (e.target && e.target.tagName === "INPUT" && e.target.type === "number") {
        requestAnimationFrame(() => e.target.select());
      }
    };
    document.addEventListener("wheel", blurNumberOnWheel, { passive: true });
    document.addEventListener("focusin", selectOnFocus);
    return () => {
      document.removeEventListener("wheel", blurNumberOnWheel);
      document.removeEventListener("focusin", selectOnFocus);
    };
  }, []);

  useEffect(() => {
    (async () => {
      const emps = await loadKey("autogear-employees", DEFAULT_EMPLOYEES);
      const elig = await loadKey("autogear-eligibility", DEFAULT_ELIGIBILITY);
      const cls = await loadKey("autogear-claims", []);
      setEmployees(emps);
      setEligibility(elig);
      setClaims(cls);
      if (emps === DEFAULT_EMPLOYEES) await saveKey("autogear-employees", DEFAULT_EMPLOYEES);
      setLoading(false);
    })();
  }, []);

  const persistEmployees = useCallback(async (next) => {
    setEmployees(next);
    await saveKey("autogear-employees", next);
  }, []);
  const persistEligibility = useCallback(async (next) => {
    setEligibility(next);
    await saveKey("autogear-eligibility", next);
  }, []);
  const persistClaims = useCallback(async (next) => {
    setClaims(next);
    await saveKey("autogear-claims", next);
  }, []);

  const handleLogin = (emp) => {
    setUser(emp);
    setScreen("dashboard");
  };
  const handleLogout = () => {
    setUser(null);
    setScreen("dashboard");
  };

  const handlePickType = (typeKey, date) => {
    setPending({ typeKey, date });
    setScreen("form");
  };

  const handleSaveClaim = async (claim) => {
    const record = {
      id: genId(),
      employee_code: user.employee_code,
      approver_code: user.reports_to || null,
      status: "pending",
      created_at: new Date().toISOString(),
      approved_by: null,
      approved_at: null,
      ...claim,
    };
    await persistClaims([...claims, record]);
    notify("Claim submitted for approval.", "success");
    setScreen("dashboard");
  };

  const handleDecide = async (claimId, status) => {
    const next = claims.map((c) =>
      c.id === claimId ? { ...c, status, approved_by: user.employee_code, approved_at: new Date().toISOString() } : c
    );
    await persistClaims(next);
    notify(status === "approved" ? "Claim approved." : "Claim rejected.", status === "approved" ? "success" : "error");
  };

  const handlePasswordChange = async (newPw) => {
    const next = employees.map((e) => (e.employee_code === user.employee_code ? { ...e, password: newPw } : e));
    await persistEmployees(next);
    setUser({ ...user, password: newPw });
  };

  if (loading) {
    return (
      <div className="app-shell">
        <div className="loading-wrap"><Gauge className="spin" size={28} /><span>Loading AutoGear…</span></div>
        <Styles />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-shell">
        <LoginScreen employees={employees} onLogin={handleLogin} />
        <Styles />
      </div>
    );
  }

  let body;
  if (screen === "dashboard") {
    body = <Dashboard user={user} claims={claims} onNavigate={setScreen} onLogout={handleLogout} />;
  } else if (screen === "create") {
    body = <CreateAllowanceMenu user={user} claims={claims} onBack={() => setScreen("dashboard")} onPick={handlePickType} />;
  } else if (screen === "form" && pending) {
    const back = () => setScreen("create");
    const { typeKey, date } = pending;
    if (typeKey === "HQ_WORKING") body = <HQWorkingForm user={user} eligibility={eligibility} date={date} onSave={handleSaveClaim} onBack={back} />;
    else if (typeKey === "SAME_DAY_RETURN") body = <SameDayReturnForm user={user} eligibility={eligibility} date={date} onSave={handleSaveClaim} onBack={back} />;
    else if (typeKey === "NIGHT_STAY") body = <NightStayForm user={user} eligibility={eligibility} date={date} onSave={handleSaveClaim} onBack={back} />;
    else if (typeKey === "MISC") body = <MiscForm date={date} onSave={handleSaveClaim} onBack={back} />;
    else body = <SimpleDayForm typeKey={typeKey} date={date} onSave={handleSaveClaim} onBack={back} />;
  } else if (screen === "tracker") {
    body = <AllowanceTracker user={user} claims={claims} onBack={() => setScreen("dashboard")} />;
  } else if (screen === "approve") {
    body = <ApproveAllowance user={user} employees={employees} claims={claims} onDecide={handleDecide} onBack={() => setScreen("dashboard")} />;
  } else if (screen === "eligibility") {
    body = <AllowanceEligibility user={user} eligibility={eligibility} onBack={() => setScreen("dashboard")} />;
  } else if (screen === "manage-employees") {
    body = <ManageEmployees employees={employees} onSave={persistEmployees} onBack={() => setScreen("dashboard")} notify={notify} />;
  } else if (screen === "manage-eligibility") {
    body = <ManageEligibility eligibility={eligibility} onSave={persistEligibility} onBack={() => setScreen("dashboard")} notify={notify} />;
  } else if (screen === "password") {
    body = <ChangePassword user={user} onSave={handlePasswordChange} onBack={() => setScreen("dashboard")} notify={notify} />;
  }

  return (
    <div className="app-shell">
      {body}
      <Toast msg={toast.msg} type={toast.type} onClose={() => setToast({ msg: "", type: toast.type })} />
      <Styles />
    </div>
  );
}

/* ================= Styles ================= */

function Styles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Rajdhani:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500;600&display=swap');

      * { box-sizing: border-box; }
      .app-shell {
        --bg: #14161B;
        --surface: #1E212B;
        --surface-2: #262A36;
        --accent: #FF6A3D;
        --accent-2: #3DDC97;
        --danger: #FF5C5C;
        --text: #F2F3F5;
        --muted: #9AA0AC;
        --border: #2A2E38;
        font-family: 'Inter', sans-serif;
        background: var(--bg);
        color: var(--text);
        min-height: 100vh;
        max-width: 480px;
        margin: 0 auto;
        position: relative;
        border-radius: 16px;
        overflow: hidden;
      }
      .loading-wrap { display:flex; align-items:center; justify-content:center; gap:10px; height: 100vh; color: var(--muted); }
      .spin { animation: spin 1.4s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }

      h1,h2,h3 { font-family: 'Rajdhani', sans-serif; font-weight: 700; letter-spacing: 0.02em; margin: 0; }

      /* Login */
      .login-wrap { display:flex; flex-direction:column; min-height:100vh; }
      .login-hero { background: linear-gradient(135deg, #20232C 0%, #14161B 70%); padding: 56px 28px 40px; text-align:center; border-bottom: 1px solid var(--border); }
      .brand-mark { width:56px; height:56px; border-radius:14px; background: linear-gradient(135deg, var(--accent), #FF9166); display:flex; align-items:center; justify-content:center; margin: 0 auto 14px; color:#14161B; }
      .brand-mark.small { width:32px; height:32px; border-radius:9px; margin:0; }
      .login-hero h1 { font-size: 34px; color: var(--text); }
      .login-hero p { color: var(--muted); margin-top: 4px; font-size: 14px; letter-spacing: 0.04em; text-transform: uppercase; }
      .login-card { margin: -24px 20px 20px; padding: 24px 20px; }
      .login-hint { text-align:center; color: var(--muted); font-size: 12px; margin-top: 12px; }

      /* Cards & layout */
      .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px; margin-bottom: 14px; }
      .accent-card { border-left: 3px solid var(--accent); }
      .page-pad { padding: 16px; }
      .form-pad { padding-bottom: 40px; }

      .topbar { display:flex; align-items:center; justify-content:space-between; padding: 16px; border-bottom:1px solid var(--border); position: sticky; top:0; background: var(--bg); z-index:5; }
      .topbar-hero { background: linear-gradient(120deg, #20232C, #14161B); }
      .topbar-title { font-family:'Rajdhani', sans-serif; font-weight:700; font-size:19px; letter-spacing: 0.02em; }
      .iconbtn { background: var(--surface-2); border: 1px solid var(--border); color: var(--text); border-radius: 10px; width:36px; height:36px; display:flex; align-items:center; justify-content:center; cursor:pointer; }
      .iconbtn:hover { border-color: var(--accent); }

      .welcome-block { margin: 4px 0 18px; }
      .welcome-code { color: var(--muted); font-size: 13px; letter-spacing: 0.03em; }
      .welcome-name { font-family:'Rajdhani', sans-serif; font-size: 22px; font-weight:700; margin-top:2px; }

      .tile-grid { display:grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      .tile { position:relative; background: var(--surface); border:1px solid var(--border); border-radius: 14px; padding: 22px 10px; display:flex; flex-direction:column; align-items:center; gap:10px; color: var(--text); cursor:pointer; font-size: 13.5px; font-weight:500; text-align:center; }
      .tile:hover { border-color: var(--accent); transform: translateY(-1px); }
      .tile svg { color: var(--accent); }
      .tile-danger svg { color: var(--danger); }
      .tile-badge { position:absolute; top:8px; right:10px; background: var(--danger); color:#fff; font-size: 11px; font-weight:700; padding: 1px 7px; border-radius: 999px; }

      .field { display:block; margin-bottom: 14px; }
      .field-label { display:block; font-size: 12.5px; color: var(--muted); margin-bottom: 6px; letter-spacing: 0.02em; }
      .input { width:100%; background: var(--surface-2); border: 1px solid var(--border); color: var(--text); border-radius: 10px; padding: 11px 12px; font-size: 14.5px; font-family:'Inter', sans-serif; }
      .input:focus { outline: none; border-color: var(--accent); }
      .date-input { background: transparent; border: none; padding: 0; font-size: 15px; font-weight:600; }
      .form-error { color: var(--danger); font-size: 13px; margin: -6px 0 12px; }

      .btn { border:none; border-radius: 10px; padding: 12px 16px; font-weight:600; font-size:14.5px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:6px; }
      .btn-primary { background: linear-gradient(135deg, var(--accent), #FF8A5B); color: #14161B; }
      .btn-outline { background: transparent; border: 1px solid var(--border); color: var(--text); }
      .btn-success { background: var(--accent-2); color: #0C2118; }
      .btn-danger { background: var(--danger); color: #2B0A0A; }
      .btn-block { width:100%; }
      .btn-sm { padding: 8px 12px; font-size: 13px; }
      .save-row { margin-top: 8px; }
      .save-row.two { display:grid; grid-template-columns: 1fr 1fr; gap: 10px; }

      .date-nav { display:flex; align-items:center; justify-content:space-between; gap:10px; }
      .date-nav-mid { flex:1; text-align:center; }
      .status-line { font-size: 12.5px; margin-top: 4px; }
      .status-pending { color: var(--muted); }
      .status-done { color: var(--accent-2); }

      .kv { display:flex; justify-content:space-between; padding: 6px 0; border-bottom: 1px dashed var(--border); font-size: 14px; margin-bottom: 10px; }
      .kv:last-child { border-bottom: none; }
      .kv span { color: var(--muted); }

      .odometer { font-family: 'JetBrains Mono', monospace; font-weight:600; font-size: 20px; color: var(--accent); letter-spacing: 0.02em; }
      .odometer-sm { font-size: 15px; }

      .total-strip { display:flex; justify-content:space-between; align-items:center; background: var(--surface-2); border-radius: 12px; padding: 14px 16px; margin: 6px 0 14px; font-weight:600; }

      .toggle-row { display:flex; align-items:center; justify-content:space-between; margin-bottom: 12px; font-size: 14px; }
      .switch { position:relative; width:42px; height:24px; display:inline-block; }
      .switch input { opacity:0; width:0; height:0; }
      .slider { position:absolute; inset:0; background: var(--surface-2); border:1px solid var(--border); border-radius: 999px; cursor:pointer; transition: .2s; }
      .slider:before { content:""; position:absolute; width:18px; height:18px; left:2px; top:2px; background: var(--muted); border-radius:50%; transition:.2s; }
      .switch input:checked + .slider { background: rgba(255,106,61,0.25); border-color: var(--accent); }
      .switch input:checked + .slider:before { transform: translateX(18px); background: var(--accent); }

      .mode-row { display:flex; gap:8px; margin-bottom: 12px; flex-wrap:wrap; }
      .mode-chip { background: var(--surface-2); border:1px solid var(--border); color: var(--muted); padding: 7px 12px; border-radius: 999px; font-size: 13px; cursor:pointer; }
      .mode-chip-active { border-color: var(--accent); color: var(--accent); background: rgba(255,106,61,0.1); }
      .travel-block { margin-bottom: 6px; }

      .tabs { display:flex; gap:8px; margin-bottom: 14px; overflow-x:auto; }
      .tab { background: var(--surface); border:1px solid var(--border); color: var(--muted); padding: 8px 14px; border-radius: 999px; font-size: 13.5px; cursor:pointer; white-space:nowrap; }
      .tab-active { color: #14161B; background: var(--accent); border-color: var(--accent); font-weight:600; }

      .table { width:100%; border-collapse: collapse; font-size: 14px; }
      .table th, .table td { text-align:left; padding: 9px 6px; border-bottom: 1px solid var(--border); }
      .table th { color: var(--muted); font-weight:600; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.03em; }
      .table-total td { font-weight:700; border-top: 2px solid var(--border); border-bottom:none; }

      .list-stack { display:flex; flex-direction:column; gap: 10px; }
      .claim-row { display:flex; gap: 14px; align-items:center; padding: 14px; }
      .claim-date { width:44px; text-align:center; flex-shrink:0; }
      .claim-date-day { font-family:'Rajdhani', sans-serif; font-weight:700; font-size:20px; line-height:1; }
      .claim-date-mon { font-size: 11px; color: var(--muted); text-transform:uppercase; }
      .claim-mid { flex:1; display:flex; flex-direction:column; gap:2px; }
      .claim-type { font-weight:600; font-size:14.5px; }
      .muted { color: var(--muted); font-size: 12.5px; margin-top: 2px; }

      .badge { display:inline-block; font-size: 11px; font-weight:700; text-transform:uppercase; letter-spacing:0.03em; padding: 3px 9px; border-radius: 999px; width:fit-content; }
      .badge-pending { background: rgba(255,193,7,0.15); color: #FFC107; }
      .badge-approved { background: rgba(61,220,151,0.15); color: var(--accent-2); }
      .badge-rejected { background: rgba(255,92,92,0.15); color: var(--danger); }

      .approve-row { padding: 14px; }
      .approve-top { display:flex; justify-content:space-between; align-items:flex-start; gap: 10px; margin-bottom: 10px; }
      .approve-actions { display:flex; gap:8px; }

      .emp-row { display:flex; justify-content:space-between; align-items:center; padding: 14px; gap:10px; }

      .empty-state { text-align:center; color: var(--muted); padding: 40px 10px; font-size: 14px; }

      .toast { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); max-width: 420px; width: calc(100% - 40px); background: var(--surface-2); border: 1px solid var(--border); color: var(--text); padding: 12px 16px; border-radius: 10px; font-size: 13.5px; text-align:center; z-index: 50; cursor:pointer; }
      .toast-success { border-color: var(--accent-2); }
      .toast-error { border-color: var(--danger); }

      @media (max-width: 380px) {
        .tile-grid { gap: 9px; }
        .tile { padding: 16px 6px; font-size: 12.5px; }
      }
    `}</style>
  );
}
