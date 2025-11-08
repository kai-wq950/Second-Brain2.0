
// Second Brain React SPA using CDN React (no build tools needed)

const { useState, useEffect, useMemo } = React;

// --- Helpers ---

const STORAGE_KEY = "second_brain_state_v1";

const defaultState = {
  theme: "light",
  accent: "aero",
  font: "inter",
  dashboardDensity: "medium",
  animation: "smooth",
  tasks: [
    { id: 1, title: "Finish physics problems", dueDate: todayPlus(0), category: "Study", done: false },
    { id: 2, title: "Guitar practice 20 min", dueDate: todayPlus(0), category: "Guitar", done: false },
    { id: 3, title: "Gym session", dueDate: todayPlus(1), category: "Fitness", done: false }
  ],
  notes: [],
  studySessions: [], // {id, subject, minutes, date}
  finances: {
    target: 2000,
    saved: 350,
    transactions: []
  },
  fitnessLogs: [], // {id, type, minutes, date}
  workShifts: [] // {id, date, start, end}
};

function todayPlus(delta) {
  const d = new Date();
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

const accentThemes = {
  aero: {
    name: "Aero Blue",
    accent: "#4f8cff"
  },
  forest: {
    name: "Forest Mist",
    accent: "#10b981"
  },
  ember: {
    name: "Ember Glow",
    accent: "#f97316"
  },
  violet: {
    name: "Night Violet",
    accent: "#8b5cf6"
  }
};

const fontMap = {
  inter: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  aero: "'Rajdhani', system-ui, sans-serif",
  sfpro: "'SF Pro Display', -apple-system, system-ui, sans-serif"
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw);
    return { ...defaultState, ...parsed };
  } catch (e) {
    console.warn("Failed to load state", e);
    return defaultState;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn("Failed to save state", e);
  }
}

// --- Core App Component ---

function App() {
  const [state, setState] = useState(loadState);
  const [page, setPage] = useState("dashboard");
  const [mobileNavPage, setMobileNavPage] = useState("dashboard");

  // Apply theme and accent to CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const accentDef = accentThemes[state.accent] || accentThemes.aero;
    root.style.setProperty("--accent", accentDef.accent);
    root.style.setProperty("--font-main", fontMap[state.font] || fontMap.inter);

    if (state.theme === "dark") {
      document.body.classList.add("dark-theme");
    } else {
      document.body.classList.remove("dark-theme");
    }

    // Dashboard density could adjust CSS in future
  }, [state.theme, state.accent, state.font, state.dashboardDensity]);

  // Persist state
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Derived convenience values
  const tasksDueToday = useMemo(() => {
    const today = todayPlus(0);
    return state.tasks.filter(t => t.dueDate === today && !t.done);
  }, [state.tasks]);

  const nextEventStub = useMemo(() => {
    // Placeholder; in a real app this would be from Google Calendar API
    return {
      title: "Study: Maths past paper",
      time: "19:00",
      location: "Desk",
      date: todayPlus(0)
    };
  }, []);

  function updateState(patch) {
    setState(prev => ({ ...prev, ...patch }));
  }

  function addTask(task) {
    updateState({
      tasks: [
        ...state.tasks,
        {
          id: Date.now(),
          done: false,
          ...task
        }
      ]
    });
  }

  function toggleTask(id) {
    updateState({
      tasks: state.tasks.map(t => t.id === id ? { ...t, done: !t.done } : t)
    });
  }

  function addNote(text) {
    if (!text.trim()) return;
    updateState({
      notes: [
        ...state.notes,
        {
          id: Date.now(),
          text: text.trim(),
          createdAt: new Date().toISOString()
        }
      ]
    });
  }

  function addStudySession(session) {
    updateState({
      studySessions: [
        ...state.studySessions,
        { id: Date.now(), ...session }
      ]
    });
  }

  function addFitnessLog(log) {
    updateState({
      fitnessLogs: [
        ...state.fitnessLogs,
        { id: Date.now(), ...log }
      ]
    });
  }

  function addTransaction(tx) {
    updateState({
      finances: {
        ...state.finances,
        saved: Math.max(0, state.finances.saved + (tx.type === "income" ? tx.amount : -tx.amount)),
        transactions: [
          ...state.finances.transactions,
          { id: Date.now(), ...tx }
        ]
      }
    });
  }

  const contentProps = {
    state,
    updateState,
    addTask,
    toggleTask,
    addNote,
    addStudySession,
    addFitnessLog,
    addTransaction,
    tasksDueToday,
    nextEventStub
  };

  const effectivePage = window.innerWidth <= 720 ? mobileNavPage : page;

  useEffect(() => {
    function handleResize() {
      // Trigger re-render: we'll just update a dummy state via setPage
      setPage(p => p);
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <div className="app-shell">
      <TopNav
        page={page}
        onPageChange={setPage}
        onQuickNote={() => {
          const text = prompt("Quick note");
          if (text) addNote(text);
        }}
        onToggleTheme={() => {
          updateState({ theme: state.theme === "dark" ? "light" : "dark" });
        }}
      />
      <main className="app-main">
        {effectivePage === "dashboard" && <Dashboard {...contentProps} />}
        {effectivePage === "study" && <StudyPage {...contentProps} />}
        {effectivePage === "life" && <LifePage {...contentProps} />}
        {effectivePage === "work" && <WorkPage {...contentProps} />}
        {effectivePage === "insights" && <InsightsPage {...contentProps} />}
        {effectivePage === "settings" && <SettingsPage {...contentProps} />}
      </main>
      <BottomNav
        page={mobileNavPage}
        onPageChange={setMobileNavPage}
      />
    </div>
  );
}

// --- Top Navigation ---

function TopNav({ page, onPageChange, onQuickNote, onToggleTheme }) {
  const links = [
    ["dashboard", "Dashboard"],
    ["study", "Study"],
    ["life", "Life"],
    ["work", "Work"],
    ["insights", "Insights"],
    ["settings", "Settings"]
  ];
  return (
    <header className="app-top-nav">
      <div className="app-logo">
        <div className="app-logo-badge" />
        <span>Second Brain</span>
      </div>
      <nav className="app-nav-links">
        {links.map(([id, label]) => (
          <button
            key={id}
            className={"app-nav-link" + (page === id ? " active" : "")}
            onClick={() => onPageChange(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      <div className="app-nav-actions">
        <button className="icon-button" title="Quick note" onClick={onQuickNote}>✏️</button>
        <button className="icon-button" title="Toggle theme" onClick={onToggleTheme}>🌓</button>
      </div>
    </header>
  );
}

// --- Bottom nav (mobile) ---

function BottomNav({ page, onPageChange }) {
  const links = [
    ["dashboard", "🏠", "Home"],
    ["study", "📚", "Study"],
    ["life", "🌿", "Life"],
    ["work", "💼", "Work"],
    ["settings", "⚙️", "Settings"]
  ];
  return (
    <nav className="app-bottom-nav">
      <div className="bottom-nav-row">
        {links.map(([id, icon, label]) => (
          <button
            key={id}
            className={"bottom-nav-btn" + (page === id ? " active" : "")}
            onClick={() => onPageChange(id)}
          >
            <div>{icon}</div>
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

// --- Dashboard ---

function Dashboard({
  state,
  addTask,
  toggleTask,
  addNote,
  tasksDueToday,
  nextEventStub
}) {
  const [captureValue, setCaptureValue] = useState("");
  const [showTypeChooser, setShowTypeChooser] = useState(false);

  const now = new Date();
  const greeting = getGreeting(now);
  const dateLabel = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const timeLabel = now.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

  function handleCaptureSubmit() {
    if (!captureValue.trim()) return;
    setShowTypeChooser(true);
  }

  function handleCaptureType(type) {
    const text = captureValue.trim();
    if (!text) return;
    if (type === "task") {
      addTask({
        title: text,
        dueDate: todayPlus(0),
        category: "Inbox"
      });
    } else if (type === "note") {
      addNote(text);
    } else {
      addNote("[Idea] " + text);
    }
    setCaptureValue("");
    setShowTypeChooser(false);
  }

  const goalStats = getGoalStats(state);

  return (
    <>
      <section className="dashboard-header-row">
        <div className="card">
          <div className="dashboard-greeting">{greeting}, Kai.</div>
          <div className="dashboard-subline text-muted">
            {dateLabel} · {timeLabel}
          </div>
          <div style={{ marginTop: "0.7rem", fontSize: "0.84rem" }} className="tagline">
            Today&apos;s focus: keep your streaks alive and move projects 1% forward.
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <div className="card-title">Weather (placeholder)</div>
          </div>
          <div style={{ fontSize: "2rem", fontWeight: 600 }}>18°</div>
          <div className="text-muted" style={{ fontSize: "0.9rem" }}>Highcliffe · Partly cloudy</div>
          <div style={{ marginTop: "0.7rem", fontSize: "0.8rem" }}>
            Live weather requires an API key – this is a design placeholder. You can wire it up later.
          </div>
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Tasks Due Today</div>
          </div>
          <ul className="task-list">
            {tasksDueToday.length === 0 && (
              <li className="text-muted" style={{ fontSize: "0.84rem" }}>
                Nothing urgent. Maybe pull something from later this week?
              </li>
            )}
            {tasksDueToday.map(task => (
              <li key={task.id} className="task-item">
                <div
                  className="task-checkbox"
                  onClick={() => toggleTask(task.id)}
                >
                  {task.done ? "✓" : ""}
                </div>
                <label onClick={() => toggleTask(task.id)} style={{ textDecoration: task.done ? "line-through" : "none", opacity: task.done ? 0.55 : 1 }}>
                  {task.title}
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Next Event</div>
          </div>
          <div style={{ fontSize: "0.9rem", marginBottom: "0.35rem" }}>
            <strong>{nextEventStub.time}</strong> · {nextEventStub.title}
          </div>
          <div className="text-muted" style={{ fontSize: "0.82rem" }}>
            {nextEventStub.location} · {nextEventStub.date}
          </div>
          <div style={{ marginTop: "0.7rem", fontSize: "0.8rem" }} className="text-muted">
            Google Calendar sync can be added later with the API – this is a placeholder card.
          </div>
        </div>

        <StudyTimerCard />

        <div className="card">
          <div className="card-header">
            <div className="card-title">Daily Goals</div>
          </div>
          <GoalRow label="Study" current={goalStats.studyMinutes} target={120} />
          <GoalRow label="Guitar" current={goalStats.guitarMinutes} target={20} />
          <GoalRow label="Fitness" current={goalStats.fitnessMinutes} target={40} />
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Spotify</div>
          </div>
          <div className="spotify-widget">
            <div className="spotify-artwork" />
            <div className="spotify-meta">
              <div style={{ fontSize: "0.78rem", opacity: 0.7 }}>Currently playing (placeholder)</div>
              <div><strong>Trap Royalty – Mix Session</strong></div>
              <div style={{ fontSize: "0.78rem", opacity: 0.8 }}>Connect Spotify via API later</div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Quick Capture</div>
          </div>
          <div className="quick-capture-wrapper">
            <input
              className="quick-capture-input"
              placeholder="Dump an idea, reminder, or task..."
              value={captureValue}
              onChange={e => setCaptureValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter") {
                  handleCaptureSubmit();
                }
              }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <button className="btn secondary" onClick={handleCaptureSubmit}>Save</button>
              {showTypeChooser && (
                <div className="quick-capture-popup">
                  <button className="btn secondary" onClick={() => handleCaptureType("task")}>Task</button>
                  <button className="btn secondary" onClick={() => handleCaptureType("note")}>Note</button>
                  <button className="btn secondary" onClick={() => handleCaptureType("idea")}>Idea</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function getGreeting(now) {
  const h = now.getHours();
  if (h < 6) return "Late night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function getGoalStats(state) {
  // Very simple derived stats from studySessions and fitnessLogs
  const today = todayPlus(0);
  let studyMinutes = 0;
  let fitnessMinutes = 0;
  let guitarMinutes = 0;

  state.studySessions.forEach(s => {
    if (s.date === today) {
      if (s.subject === "Guitar") guitarMinutes += s.minutes;
      else studyMinutes += s.minutes;
    }
  });

  state.fitnessLogs.forEach(f => {
    if (f.date === today) fitnessMinutes += f.minutes;
  });

  return { studyMinutes, fitnessMinutes, guitarMinutes };
}

function GoalRow({ label, current, target }) {
  const pct = Math.min(100, Math.round((current / target) * 100));
  return (
    <div style={{ marginBottom: "0.45rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", marginBottom: "0.08rem" }}>
        <span>{label}</span>
        <span className="text-muted">{current} / {target} min</span>
      </div>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: pct + "%" }} />
      </div>
    </div>
  );
}

// --- Study Timer Card ---

function StudyTimerCard() {
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = String(secondsLeft % 60).padStart(2, "0");

  function resetTimer() {
    setSecondsLeft(25 * 60);
    setRunning(false);
  }

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Active Study Timer</div>
      </div>
      <div className="timer-display">
        {minutes}:{seconds}
      </div>
      <div className="text-muted" style={{ fontSize: "0.8rem", marginTop: "0.1rem" }}>
        Pomodoro · 25 minutes · tap start to begin
      </div>
      <div className="timer-controls">
        <button className="btn" onClick={() => setRunning(r => !r)}>
          {running ? "Pause" : "Start"}
        </button>
        <button className="btn secondary" onClick={resetTimer}>Reset</button>
      </div>
    </div>
  );
}

// --- Study Page ---

function StudyPage({ state, addStudySession }) {
  const [tab, setTab] = useState("planner");
  return (
    <>
      <div className="page-title-row">
        <h1 className="page-title">Study</h1>
        <div className="subtabs">
          <button className={"subtab" + (tab === "planner" ? " active" : "")} onClick={() => setTab("planner")}>
            Revision Planner
          </button>
          <button className={"subtab" + (tab === "history" ? " active" : "")} onClick={() => setTab("history")}>
            Study History
          </button>
          <button className={"subtab" + (tab === "timer" ? " active" : "")} onClick={() => setTab("timer")}>
            Timer
          </button>
          <button className={"subtab" + (tab === "assignments" ? " active" : "")} onClick={() => setTab("assignments")}>
            Upcoming Work
          </button>
        </div>
      </div>

      {tab === "planner" && <RevisionPlanner state={state} />}
      {tab === "history" && <StudyHistory state={state} />}
      {tab === "timer" && <StudyTimerFull addStudySession={addStudySession} />}
      {tab === "assignments" && <AssignmentsView state={state} />}
    </>
  );
}

function RevisionPlanner({ state }) {
  // Minimal fake planner based on tasks marked Study
  const today = new Date();
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date();
    d.setDate(today.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const hasStudy = state.tasks.some(t => t.category === "Study" && t.dueDate === iso);
    days.push({ iso, label: d.getDate(), hasStudy });
  }
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Next 7 days</div>
        <div className="card-subtitle">Colour-coded when you have study tasks due</div>
      </div>
      <div className="calendar-grid">
        {days.map((d, idx) => (
          <div
            key={d.iso}
            className={
              "calendar-cell" +
              (idx === 0 ? " today" : "") +
              (d.hasStudy ? " hasStudy" : "")
            }
            style={d.hasStudy ? { background: "var(--accent-soft)", fontWeight: 600 } : {}}
          >
            {d.label}
          </div>
        ))}
      </div>
      <div className="text-muted" style={{ marginTop: "0.5rem", fontSize: "0.8rem" }}>
        Proper auto-scheduling could be added later; this view gives you a fast feel for what&apos;s loaded.
      </div>
    </div>
  );
}

function StudyHistory({ state }) {
  const bySubject = {};
  state.studySessions.forEach(s => {
    bySubject[s.subject] = (bySubject[s.subject] || 0) + s.minutes;
  });
  const subjects = Object.keys(bySubject);
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Study History</div>
        <div className="card-subtitle">Minutes logged per subject</div>
      </div>
      {subjects.length === 0 && (
        <div className="text-muted" style={{ fontSize: "0.85rem" }}>
          No study sessions logged yet. Use the Timer tab to track a session and it will appear here.
        </div>
      )}
      {subjects.length > 0 && (
        <ul className="task-list">
          {subjects.map(sub => (
            <li key={sub} className="task-item">
              <span style={{ flex: 1 }}>{sub}</span>
              <span className="text-muted">{bySubject[sub]} min</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StudyTimerFull({ addStudySession }) {
  const [subject, setSubject] = useState("Physics");
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSeconds(prev => {
        if (prev <= 1) {
          clearInterval(id);
          handleFinish();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  function handleFinish() {
    const minutes = Math.round((25 * 60 - seconds) / 60);
    if (minutes > 0) {
      addStudySession({
        subject,
        minutes,
        date: todayPlus(0)
      });
    }
  }

  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");

  function reset() {
    setSeconds(25 * 60);
    setRunning(false);
  }

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Focused Study Session</div>
        <div className="card-subtitle">Logs to history when you complete</div>
      </div>
      <div className="field-group">
        <label>Subject</label>
        <select value={subject} onChange={e => setSubject(e.target.value)}>
          <option>Physics</option>
          <option>Maths</option>
          <option>Further Maths</option>
          <option>Computer Science</option>
          <option>Guitar</option>
        </select>
      </div>
      <div className="timer-display">{minutes}:{secs}</div>
      <div className="timer-controls">
        <button className="btn" onClick={() => setRunning(r => !r)}>
          {running ? "Pause" : "Start"}
        </button>
        <button className="btn secondary" onClick={reset}>Reset</button>
      </div>
      <div className="text-muted" style={{ marginTop: "0.5rem", fontSize: "0.8rem" }}>
        When a session completes, it&apos;s added to Study History and contributes to your streaks.
      </div>
    </div>
  );
}

function AssignmentsView({ state }) {
  const assignments = state.tasks.filter(t => t.category === "Study");
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Upcoming Assignments</div>
      </div>
      {assignments.length === 0 && (
        <div className="text-muted" style={{ fontSize: "0.84rem" }}>
          Tag tasks as Study to see them here.
        </div>
      )}
      {assignments.length > 0 && (
        <table className="table">
          <thead>
            <tr><th>Task</th><th>Due</th></tr>
          </thead>
          <tbody>
            {assignments.map(a => (
              <tr key={a.id} className="table-row">
                <td>{a.title}</td>
                <td>{a.dueDate}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// --- Life Page ---

function LifePage({ state, addFitnessLog, addTransaction }) {
  const [tab, setTab] = useState("finances");
  return (
    <>
      <div className="page-title-row">
        <h1 className="page-title">Life</h1>
        <div className="subtabs">
          <button className={"subtab" + (tab === "finances" ? " active" : "")} onClick={() => setTab("finances")}>
            Finances
          </button>
          <button className={"subtab" + (tab === "health" ? " active" : "")} onClick={() => setTab("health")}>
            Health & Fitness
          </button>
          <button className={"subtab" + (tab === "travel" ? " active" : "")} onClick={() => setTab("travel")}>
            Travel & Adventure
          </button>
        </div>
      </div>

      {tab === "finances" && <FinancesCard state={state} addTransaction={addTransaction} />}
      {tab === "health" && <HealthFitnessCard state={state} addFitnessLog={addFitnessLog} />}
      {tab === "travel" && <TravelLogCard />}
    </>
  );
}

function FinancesCard({ state, addTransaction }) {
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("income");
  const { target, saved, transactions } = state.finances;
  const pct = Math.min(100, Math.round((saved / target) * 100));

  function handleAdd() {
    const value = parseFloat(amount);
    if (isNaN(value) || value === 0) return;
    addTransaction({
      type,
      amount: Math.abs(value),
      description: type === "income" ? "Top-up" : "Spend",
      date: todayPlus(0)
    });
    setAmount("");
  }

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Uni & Projects Savings</div>
      </div>
      <div style={{ marginBottom: "0.6rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
          <span>Saved</span>
          <span>£{saved.toFixed(0)} / £{target.toFixed(0)}</span>
        </div>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: pct + "%" }} />
        </div>
      </div>
      <div className="field-group">
        <label>Quick transaction</label>
        <div style={{ display: "flex", gap: "0.35rem" }}>
          <select value={type} onChange={e => setType(e.target.value)} style={{ maxWidth: "120px" }}>
            <option value="income">Add</option>
            <option value="expense">Spend</option>
          </select>
          <input
            type="number"
            placeholder="Amount"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
          <button className="btn" onClick={handleAdd}>Save</button>
        </div>
      </div>
      <div className="text-muted" style={{ fontSize: "0.78rem" }}>
        Recent:
      </div>
      <ul className="task-list">
        {transactions.slice(-3).reverse().map(tx => (
          <li key={tx.id} className="task-item">
            <span style={{ flex: 1 }}>{tx.description}</span>
            <span className="text-muted">{tx.type === "income" ? "+" : "-"}£{tx.amount}</span>
          </li>
        ))}
        {transactions.length === 0 && (
          <li className="text-muted" style={{ fontSize: "0.8rem" }}>
            No transactions yet. Log a top-up or expense to see it here.
          </li>
        )}
      </ul>
    </div>
  );
}

function HealthFitnessCard({ state, addFitnessLog }) {
  const [type, setType] = useState("Gym");
  const [minutes, setMinutes] = useState("");
  const todayLogs = state.fitnessLogs.filter(l => l.date === todayPlus(0));
  const totalToday = todayLogs.reduce((sum, l) => sum + l.minutes, 0);

  function handleAdd() {
    const value = parseInt(minutes, 10);
    if (isNaN(value) || value <= 0) return;
    addFitnessLog({
      type,
      minutes: value,
      date: todayPlus(0)
    });
    setMinutes("");
  }

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Health & Fitness</div>
        <div className="card-subtitle">Track gym, surf, and general movement</div>
      </div>
      <div className="field-group">
        <label>Log activity</label>
        <div style={{ display: "flex", gap: "0.35rem" }}>
          <select value={type} onChange={e => setType(e.target.value)}>
            <option>Gym</option>
            <option>Surf</option>
            <option>Swim</option>
            <option>Run</option>
          </select>
          <input
            type="number"
            placeholder="Minutes"
            value={minutes}
            onChange={e => setMinutes(e.target.value)}
          />
          <button className="btn" onClick={handleAdd}>Add</button>
        </div>
      </div>
      <div className="text-muted" style={{ fontSize: "0.86rem", marginBottom: "0.4rem" }}>
        Today total: {totalToday} min
      </div>
      <ul className="task-list">
        {todayLogs.map(l => (
          <li key={l.id} className="task-item">
            <span style={{ flex: 1 }}>{l.type}</span>
            <span className="text-muted">{l.minutes} min</span>
          </li>
        ))}
        {todayLogs.length === 0 && (
          <li className="text-muted" style={{ fontSize: "0.8rem" }}>
            No logs yet today.
          </li>
        )}
      </ul>
    </div>
  );
}

function TravelLogCard() {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Travel & Adventure</div>
      </div>
      <div className="chart-placeholder" style={{ marginBottom: "0.7rem" }} />
      <div className="text-muted" style={{ fontSize: "0.82rem" }}>
        In the full version this could be an interactive map. For now, use this area to jot down trips, surf spots,
        and ideas for future adventures.
      </div>
    </div>
  );
}

// --- Work Page ---

function WorkPage({ state, updateState }) {
  const [date, setDate] = useState(todayPlus(0));
  const [start, setStart] = useState("17:00");
  const [end, setEnd] = useState("21:00");

  function addShift() {
    if (!date || !start || !end) return;
    updateState({
      workShifts: [
        ...state.workShifts,
        { id: Date.now(), date, start, end, done: false }
      ]
    });
  }

  function toggleShift(id) {
    updateState({
      workShifts: state.workShifts.map(s => s.id === id ? { ...s, done: !s.done } : s)
    });
  }

  const upcoming = state.workShifts.slice().sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">Work Rota</div>
        <div className="card-subtitle">Log shifts and check for timetable clashes manually</div>
      </div>
      <div className="field-group">
        <label>New shift</label>
        <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ maxWidth: "150px" }} />
          <input type="time" value={start} onChange={e => setStart(e.target.value)} />
          <input type="time" value={end} onChange={e => setEnd(e.target.value)} />
          <button className="btn" onClick={addShift}>Add shift</button>
        </div>
      </div>
      <ul className="task-list">
        {upcoming.map(shift => (
          <li key={shift.id} className="task-item">
            <div className="task-checkbox" onClick={() => toggleShift(shift.id)}>
              {shift.done ? "✓" : ""}
            </div>
            <label onClick={() => toggleShift(shift.id)} style={{ flex: 1 }}>
              {shift.date} · {shift.start}–{shift.end}
            </label>
          </li>
        ))}
        {upcoming.length === 0 && (
          <li className="text-muted" style={{ fontSize: "0.8rem" }}>
            No shifts logged yet.
          </li>
        )}
      </ul>
      <div className="text-muted" style={{ fontSize: "0.78rem", marginTop: "0.4rem" }}>
        Automatic clash detection with your school timetable can be added later when we wire in your calendar.
      </div>
    </div>
  );
}

// --- Insights Page ---

function InsightsPage({ state }) {
  const today = todayPlus(0);
  const thisWeekDates = [];
  const base = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(base.getDate() - i);
    thisWeekDates.push(d.toISOString().slice(0, 10));
  }

  // Streaks: simple check if there is at least one item on consecutive days
  const studyStreak = computeStreak(thisWeekDates, state.studySessions, "study");
  const fitnessStreak = computeStreak(thisWeekDates, state.fitnessLogs, "fitness");

  const hoursBySubject = {};
  state.studySessions.forEach(s => {
    hoursBySubject[s.subject] = (hoursBySubject[s.subject] || 0) + s.minutes / 60;
  });

  const plannedSessions = 7; // placeholder
  const completedSessions = state.studySessions.length;
  const focusScore = plannedSessions === 0 ? 0 : Math.round((completedSessions / plannedSessions) * 100);

  const moneyPct = Math.min(100, Math.round((state.finances.saved / state.finances.target) * 100));

  return (
    <div>
      <div className="page-title-row">
        <h1 className="page-title">Insights</h1>
        <span className="text-muted" style={{ fontSize: "0.86rem" }}>Weekly snapshot</span>
      </div>
      <div className="metric-grid">
        <div className="card">
          <div className="card-title">Study streak</div>
          <div style={{ fontSize: "1.4rem", fontWeight: 600 }}>{studyStreak} days</div>
          <div className="text-muted" style={{ fontSize: "0.8rem" }}>Consecutive days with at least one study session.</div>
        </div>
        <div className="card">
          <div className="card-title">Fitness streak</div>
          <div style={{ fontSize: "1.4rem", fontWeight: 600 }}>{fitnessStreak} days</div>
          <div className="text-muted" style={{ fontSize: "0.8rem" }}>Surf / gym / run / swim activity logged.</div>
        </div>
        <div className="card">
          <div className="card-title">Focus score</div>
          <div style={{ fontSize: "1.4rem", fontWeight: 600 }}>{focusScore}%</div>
          <div className="text-muted" style={{ fontSize: "0.8rem" }}>Based on sessions logged vs a simple weekly target.</div>
        </div>
        <div className="card">
          <div className="card-title">Savings progress</div>
          <div style={{ fontSize: "1.4rem", fontWeight: 600 }}>{moneyPct}%</div>
          <div className="text-muted" style={{ fontSize: "0.8rem" }}>Toward £{state.finances.target.toFixed(0)} goal.</div>
        </div>
      </div>

      <div style={{ marginTop: "1rem", display: "grid", gridTemplateColumns: "minmax(0, 2.1fr) minmax(0, 1.2fr)", gap: "1rem" }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title">Study hours by subject</div>
          </div>
          <div className="chart-placeholder">
            {Object.entries(hoursBySubject).map(([sub, hours], idx) => (
              <div
                key={sub}
                className="chart-bar"
                style={{
                  left: 20 + idx * 40 + "px",
                  height: (hours * 22 + 12) + "px"
                }}
                title={sub + ": " + hours.toFixed(1) + " h"}
              />
            ))}
          </div>
          <div className="text-muted" style={{ fontSize: "0.8rem", marginTop: "0.4rem" }}>
            Hover bars (desktop) to see totals. This is a simple placeholder chart with custom CSS.
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <div className="card-title">This week</div>
          </div>
          <ul className="task-list">
            <li className="task-item">
              <span>Sessions logged</span>
              <span className="text-muted">{completedSessions}</span>
            </li>
            <li className="task-item">
              <span>Today&apos;s date</span>
              <span className="text-muted">{today}</span>
            </li>
            <li className="task-item">
              <span>Fitness entries</span>
              <span className="text-muted">{state.fitnessLogs.length}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function computeStreak(dates, entries, mode) {
  let streak = 0;
  for (let i = dates.length - 1; i >= 0; i--) {
    const date = dates[i];
    const hasEntry = mode === "study"
      ? entries.some(s => s.date === date)
      : entries.some(e => e.date === date);
    if (hasEntry) streak++;
    else break;
  }
  return streak;
}

// --- Settings Page ---

function SettingsPage({ state, updateState }) {
  const themeNames = {
    aero: "Aero Blue",
    forest: "Forest Mist",
    ember: "Ember Glow",
    violet: "Night Violet"
  };

  return (
    <div>
      <div className="page-title-row">
        <h1 className="page-title">Settings</h1>
        <span className="text-muted" style={{ fontSize: "0.86rem" }}>Make it feel like yours</span>
      </div>
      <div className="settings-grid">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Theme</div>
          </div>
          <div className="field-group">
            <label>Mode</label>
            <div className="chip-row">
              <button
                className="btn secondary"
                onClick={() => updateState({ theme: "light" })}
              >
                Light
              </button>
              <button
                className="btn secondary"
                onClick={() => updateState({ theme: "dark" })}
              >
                Dark
              </button>
            </div>
          </div>
          <div className="field-group">
            <label>Accent palette</label>
            <div className="chip-row">
              {Object.keys(themeNames).map(id => (
                <button
                  key={id}
                  className="btn secondary"
                  style={state.accent === id ? { boxShadow: "0 0 0 2px rgba(79,140,255,0.5)" } : {}}
                  onClick={() => updateState({ accent: id })}
                >
                  {themeNames[id]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Typography & Glass</div>
          </div>
          <div className="field-group">
            <label>Font preset</label>
            <select
              value={state.font}
              onChange={e => updateState({ font: e.target.value })}
            >
              <option value="inter">Inter (clean)</option>
              <option value="sfpro">SF Pro (Apple-like)</option>
              <option value="aero">Aero Tech (Rajdhani)</option>
            </select>
          </div>
          <div className="field-group">
            <label>Blur intensity (visual)</label>
            <input
              type="range"
              min="12"
              max="32"
              value={parseInt(getComputedStyle(document.documentElement).getPropertyValue("--blur-strength")) || 22}
              onChange={e => {
                document.documentElement.style.setProperty("--blur-strength", e.target.value + "px");
              }}
            />
          </div>
          <div className="field-group">
            <label>Dashboard density</label>
            <select
              value={state.dashboardDensity}
              onChange={e => updateState({ dashboardDensity: e.target.value })}
            >
              <option value="clean">Clean</option>
              <option value="medium">Balanced</option>
              <option value="dense">Data-dense</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Mount app ---

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
