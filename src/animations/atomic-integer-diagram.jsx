import { useState, useEffect, useRef } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function AtomicIntegerDiagram() {
  const [mode, setMode] = useState("without");
  const [running, setRunning] = useState(false);
  const [memoryVal, setMemoryVal] = useState(0);
  const [threadA, setThreadA] = useState({ state: "idle", expected: null, newVal: null, status: "" });
  const [threadB, setThreadB] = useState({ state: "idle", expected: null, newVal: null, status: "" });
  const [casFlash, setCasFlash] = useState(null); // "success" | "fail" | null
  const [log, setLog] = useState([]);
  const [finalResult, setFinalResult] = useState(null);
  const [casCount, setCasCount] = useState({ success: 0, retry: 0 });
  const [compareArrow, setCompareArrow] = useState(null); // "A" | "B" | null
  const stopRef = useRef(false);

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-7), { msg, type, id: Date.now() + Math.random() }]);

  const flashCAS = async (result) => {
    setCasFlash(result);
    await sleep(600);
    setCasFlash(null);
  };

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setMemoryVal(0);
    setThreadA({ state: "idle", expected: null, newVal: null, status: "" });
    setThreadB({ state: "idle", expected: null, newVal: null, status: "" });
    setCasFlash(null);
    setLog([]);
    setFinalResult(null);
    setCasCount({ success: 0, retry: 0 });
    setCompareArrow(null);
  };

  const runWithout = async () => {
    let shared = 0;
    addLog("No atomicity — 2 threads increment x 4 times each (expect x=8)", "info");
    await sleep(700);

    setThreadA({ state: "running", expected: null, newVal: null, status: "READ" });
    setThreadB({ state: "running", expected: null, newVal: null, status: "READ" });
    await sleep(500);

    for (let round = 0; round < 4; round++) {
      if (stopRef.current) return;
      const readVal = shared;
      setThreadA((t) => ({ ...t, expected: readVal, status: `READ x=${readVal}` }));
      setThreadB((t) => ({ ...t, expected: readVal, status: `READ x=${readVal}` }));
      addLog(`Both threads READ x=${readVal} simultaneously`, "warning");
      await sleep(700);

      setThreadA((t) => ({ ...t, newVal: readVal + 1, status: `WRITE x=${readVal + 1}` }));
      await sleep(400);
      setMemoryVal(readVal + 1); shared = readVal + 1;
      addLog(`Thread A writes x=${readVal + 1}`, "warning");
      await sleep(300);

      setThreadB((t) => ({ ...t, newVal: readVal + 1, status: `WRITE x=${readVal + 1} ⚠️` }));
      setMemoryVal(readVal + 1);
      addLog(`Thread B writes x=${readVal + 1} — overwrites A! Lost update.`, "error");
      await sleep(700);
    }

    setThreadA({ state: "done", expected: null, newVal: null, status: "DONE" });
    setThreadB({ state: "done", expected: null, newVal: null, status: "DONE" });
    setFinalResult({ value: shared, expected: 8, ok: false });
    addLog(`🐛 Final x=${shared}, expected 8 — ${8 - shared} updates lost!`, "error");
  };

  const runWith = async () => {
    let shared = 0;
    let successCount = 0;
    let retryCount = 0;
    addLog("AtomicInteger uses CAS (Compare-And-Swap) hardware instruction", "success");
    await sleep(700);

    setThreadA((t) => ({ ...t, state: "running" }));
    setThreadB((t) => ({ ...t, state: "running" }));

    // 8 successful increments total, with some CAS failures/retries
    const ops = [
      { t: "A", succeed: true },
      { t: "B", succeed: false }, // B fails, retries
      { t: "B", succeed: true },
      { t: "A", succeed: true },
      { t: "B", succeed: false }, // B fails again
      { t: "B", succeed: true },
      { t: "A", succeed: true },
      { t: "A", succeed: true },
      { t: "B", succeed: true },
      { t: "A", succeed: true },
    ];

    for (const op of ops) {
      if (stopRef.current) return;
      const isA = op.t === "A";
      const setter = isA ? setThreadA : setThreadB;
      const expected = shared;
      const newVal = shared + 1;

      setter((t) => ({ ...t, expected, newVal, status: `CAS(${expected}→${newVal})` }));
      setCompareArrow(op.t);
      addLog(`Thread ${op.t}: CAS expect=${expected}, new=${newVal}`, "info");
      await sleep(500);

      if (op.succeed) {
        // CAS succeeds
        await flashCAS("success");
        shared++;
        setMemoryVal(shared);
        successCount++;
        setCasCount({ success: successCount, retry: retryCount });
        setter((t) => ({ ...t, status: `✅ CAS OK → x=${shared}` }));
        addLog(`Thread ${op.t}: CAS SUCCESS → x=${shared}`, "success");
        await sleep(400);
      } else {
        // CAS fails — memory changed by other thread
        await flashCAS("fail");
        retryCount++;
        setCasCount({ success: successCount, retry: retryCount });
        setter((t) => ({ ...t, status: `↩ RETRY (CAS fail)` }));
        addLog(`Thread ${op.t}: CAS FAIL — value changed! Retrying...`, "warning");
        await sleep(500);
      }

      setCompareArrow(null);
      await sleep(200);
    }

    setThreadA({ state: "done", expected: null, newVal: null, status: "DONE ✅" });
    setThreadB({ state: "done", expected: null, newVal: null, status: "DONE ✅" });
    setFinalResult({ value: shared, expected: 8, ok: true });
    addLog(`✅ Final x=${shared} — lock-free, no lost updates!`, "success");
  };

  const runSimulation = async () => {
    stopRef.current = false;
    setRunning(true);
    setMemoryVal(0);
    setThreadA({ state: "idle", expected: null, newVal: null, status: "" });
    setThreadB({ state: "idle", expected: null, newVal: null, status: "" });
    setCasFlash(null);
    setLog([]);
    setFinalResult(null);
    setCasCount({ success: 0, retry: 0 });
    setCompareArrow(null);

    if (mode === "without") await runWithout();
    else await runWith();

    setRunning(false);
  };

  useEffect(() => () => { stopRef.current = true; }, []);

  const logColors = { info: "#a0c4ff", warning: "#ffd166", error: "#ef476f", success: "#06d6a0" };
  const stateColor = (s) => s === "running" ? "#00d4ff" : s === "done" ? "#06d6a0" : "#2a3a50";

  return (
    <div style={{
      minHeight: "100vh",
      background: "#07090f",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e0e6f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "32px 16px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <div style={{ fontSize: 10, letterSpacing: 6, color: "#1e2d40", marginBottom: 6, textTransform: "uppercase" }}>
          Java Concurrency · Lock-Free
        </div>
        <h1 style={{
          fontSize: "clamp(24px, 5vw, 44px)",
          fontWeight: 800,
          margin: 0,
          background: "linear-gradient(135deg, #00d4ff, #7b2ff7)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: -1,
        }}>
          AtomicInteger
        </h1>
        <p style={{ color: "#2a3a50", fontSize: 12, marginTop: 6 }}>
          Compare-And-Swap · Lock-Free · Hardware Atomic
        </p>
      </div>

      {/* Toggle */}
      <div style={{
        display: "flex",
        marginBottom: 20,
        background: "#0d1321",
        borderRadius: 12,
        padding: 4,
        border: "1px solid #1a2535",
      }}>
        {["without", "with"].map((m) => (
          <button key={m} onClick={() => { reset(); setMode(m); }} style={{
            padding: "10px 22px",
            borderRadius: 8,
            border: "none",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 1,
            transition: "all 0.3s",
            background: mode === m
              ? m === "without"
                ? "linear-gradient(135deg, #ef476f, #c1121f)"
                : "linear-gradient(135deg, #00d4ff, #7b2ff7)"
              : "transparent",
            color: mode === m ? "#fff" : "#4a6080",
          }}>
            {m === "without" ? "❌ int (non-atomic)" : "✅ AtomicInteger"}
          </button>
        ))}
      </div>

      {/* Code */}
      <div style={{
        background: "#0d1321",
        border: `1px solid ${mode === "without" ? "#ef476f33" : "#00d4ff33"}`,
        borderRadius: 10,
        padding: "10px 20px",
        marginBottom: 24,
        fontSize: 12,
        color: mode === "without" ? "#ef476f" : "#00d4ff",
      }}>
        {mode === "without"
          ? "private int x = 0;  →  x++;  // READ–MODIFY–WRITE (not atomic)"
          : "AtomicInteger x = new AtomicInteger(0);  →  x.incrementAndGet();"}
      </div>

      {/* Main SVG Diagram */}
      <div style={{
        width: "100%",
        maxWidth: 720,
        background: "#0b0f1e",
        borderRadius: 20,
        border: "1px solid #1a2535",
        padding: 20,
        marginBottom: 20,
      }}>
        <svg viewBox="0 0 110 120" style={{ width: "100%", height: "auto" }}>
          <defs>
            <pattern id="g3" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#0e1525" strokeWidth="0.3" />
            </pattern>
            <radialGradient id="memGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={casFlash === "success" ? "#00d4ff" : casFlash === "fail" ? "#ef476f" : "#7b2ff7"} stopOpacity="0.3" />
              <stop offset="100%" stopColor="transparent" />
            </radialGradient>
          </defs>
          <rect width="110" height="120" fill="url(#g3)" />

          {/* ── THREAD A ── */}
          <rect x="2" y="10" width="32" height="70" rx="3"
            fill="#090e1c"
            stroke={stateColor(threadA.state)}
            strokeWidth={threadA.state === "running" ? "1" : "0.6"}
          />
          <text x="18" y="19" textAnchor="middle" fill="#4a90d9" fontSize="3.2" fontWeight="bold">THREAD A</text>

          {/* state badge */}
          <rect x="4" y="21" width="28" height="6" rx="1.5"
            fill={stateColor(threadA.state) + "22"}
            stroke={stateColor(threadA.state) + "66"} strokeWidth="0.4" />
          <text x="18" y="25.5" textAnchor="middle" fill={stateColor(threadA.state)} fontSize="2.5" fontWeight="bold">
            {threadA.state.toUpperCase()}
          </text>

          {/* expected / new */}
          <rect x="4" y="30" width="28" height="20" rx="2" fill="#060b18" stroke="#1a2535" strokeWidth="0.4" />
          <text x="18" y="37" textAnchor="middle" fill="#2a4070" fontSize="2.3">expect</text>
          <text x="18" y="43" textAnchor="middle" fill="#00d4ff" fontSize="4" fontWeight="bold">
            {threadA.expected !== null ? threadA.expected : "—"}
          </text>

          <rect x="4" y="53" width="28" height="20" rx="2" fill="#060b18" stroke="#1a2535" strokeWidth="0.4" />
          <text x="18" y="60" textAnchor="middle" fill="#2a4070" fontSize="2.3">new val</text>
          <text x="18" y="66" textAnchor="middle" fill="#7b2ff7" fontSize="4" fontWeight="bold">
            {threadA.newVal !== null ? threadA.newVal : "—"}
          </text>

          {/* status */}
          <text x="18" y="77" textAnchor="middle" fill="#4a6080" fontSize="2.3">{threadA.status}</text>

          {/* ── THREAD B ── */}
          <rect x="76" y="10" width="32" height="70" rx="3"
            fill="#090e1c"
            stroke={stateColor(threadB.state)}
            strokeWidth={threadB.state === "running" ? "1" : "0.6"}
          />
          <text x="92" y="19" textAnchor="middle" fill="#4a90d9" fontSize="3.2" fontWeight="bold">THREAD B</text>

          <rect x="78" y="21" width="28" height="6" rx="1.5"
            fill={stateColor(threadB.state) + "22"}
            stroke={stateColor(threadB.state) + "66"} strokeWidth="0.4" />
          <text x="92" y="25.5" textAnchor="middle" fill={stateColor(threadB.state)} fontSize="2.5" fontWeight="bold">
            {threadB.state.toUpperCase()}
          </text>

          <rect x="78" y="30" width="28" height="20" rx="2" fill="#060b18" stroke="#1a2535" strokeWidth="0.4" />
          <text x="92" y="37" textAnchor="middle" fill="#2a4070" fontSize="2.3">expect</text>
          <text x="92" y="43" textAnchor="middle" fill="#00d4ff" fontSize="4" fontWeight="bold">
            {threadB.expected !== null ? threadB.expected : "—"}
          </text>

          <rect x="78" y="53" width="28" height="20" rx="2" fill="#060b18" stroke="#1a2535" strokeWidth="0.4" />
          <text x="92" y="60" textAnchor="middle" fill="#2a4070" fontSize="2.3">new val</text>
          <text x="92" y="66" textAnchor="middle" fill="#7b2ff7" fontSize="4" fontWeight="bold">
            {threadB.newVal !== null ? threadB.newVal : "—"}
          </text>

          <text x="92" y="77" textAnchor="middle" fill="#4a6080" fontSize="2.3">{threadB.status}</text>

          {/* ── MEMORY / CAS ENGINE ── */}
          <rect x="36" y="18" width="38" height="50" rx="4"
            fill="#08101a"
            stroke={casFlash === "success" ? "#00d4ff" : casFlash === "fail" ? "#ef476f" : "#1a2a4a"}
            strokeWidth={casFlash ? "1.5" : "0.8"}
          />
          {casFlash && (
            <rect x="36" y="18" width="38" height="50" rx="4" fill="url(#memGlow)" />
          )}

          <text x="55" y="27" textAnchor="middle" fill="#2a4070" fontSize="2.8" fontWeight="bold">
            {mode === "with" ? "CAS ENGINE" : "MEMORY"}
          </text>
          {mode === "with" && (
            <text x="55" y="32" textAnchor="middle" fill="#1a3060" fontSize="2.2">hardware atomic</text>
          )}

          {/* memory value display */}
          <rect x="40" y="34" width="30" height="18" rx="3"
            fill="#04080f"
            stroke={casFlash === "success" ? "#00d4ff55" : casFlash === "fail" ? "#ef476f55" : "#0f1e38"}
            strokeWidth="0.6"
          />
          <text x="55" y="41" textAnchor="middle" fill="#2a4070" fontSize="2.3">
            {mode === "with" ? "AtomicInteger" : "int x"}
          </text>
          <text x="55" y="50" textAnchor="middle"
            fill={casFlash === "success" ? "#00d4ff" : casFlash === "fail" ? "#ef476f" : "#a0c8ff"}
            fontSize="8" fontWeight="bold">
            {memoryVal}
          </text>

          {/* CAS result flash label */}
          {casFlash && (
            <text x="55" y="62" textAnchor="middle"
              fill={casFlash === "success" ? "#00d4ff" : "#ef476f"}
              fontSize="3.5" fontWeight="bold">
              {casFlash === "success" ? "✓ SWAPPED" : "✗ RETRY"}
              <animate attributeName="opacity" values="1;0.4;1" dur="0.5s" repeatCount="indefinite" />
            </text>
          )}

          {/* Arrows: thread → memory */}
          {compareArrow === "A" && (
            <line x1="34" y1="43" x2="40" y2="43" stroke="#00d4ff" strokeWidth="1">
              <animate attributeName="opacity" values="1;0.2;1" dur="0.5s" repeatCount="indefinite" />
            </line>
          )}
          {compareArrow === "B" && (
            <line x1="76" y1="43" x2="70" y2="43" stroke="#00d4ff" strokeWidth="1">
              <animate attributeName="opacity" values="1;0.2;1" dur="0.5s" repeatCount="indefinite" />
            </line>
          )}

          {/* CAS steps callout */}
          {mode === "with" && (
            <>
              <text x="55" y="73" textAnchor="middle" fill="#1a3060" fontSize="2.2">1. Read current value</text>
              <text x="55" y="77" textAnchor="middle" fill="#1a3060" fontSize="2.2">2. Compare with expected</text>
              <text x="55" y="81" textAnchor="middle" fill="#1a3060" fontSize="2.2">3. Swap if match, else retry</text>
            </>
          )}

          {/* CAS stats */}
          {mode === "with" && (casCount.success > 0 || casCount.retry > 0) && (
            <g>
              <rect x="36" y="84" width="18" height="10" rx="2" fill="#00d4ff11" stroke="#00d4ff33" strokeWidth="0.4" />
              <text x="45" y="89" textAnchor="middle" fill="#00d4ff" fontSize="2.5">✓ {casCount.success} swaps</text>
              <rect x="56" y="84" width="18" height="10" rx="2" fill="#ef476f11" stroke="#ef476f33" strokeWidth="0.4" />
              <text x="65" y="89" textAnchor="middle" fill="#ef476f" fontSize="2.5">↩ {casCount.retry} retries</text>
            </g>
          )}

          {/* Final result */}
          {finalResult && (
            <g>
              <rect x="5" y="95" width="100" height="18" rx="4"
                fill={finalResult.ok ? "#00d4ff0a" : "#ef476f0a"}
                stroke={finalResult.ok ? "#00d4ff" : "#ef476f"}
                strokeWidth="0.8"
              />
              <text x="55" y="103" textAnchor="middle"
                fill={finalResult.ok ? "#00d4ff" : "#ef476f"}
                fontSize="3" fontWeight="bold">
                {finalResult.ok
                  ? `✅ x=${finalResult.value} — Lock-free, zero lost updates`
                  : `🐛 x=${finalResult.value}, expected ${finalResult.expected} — ${finalResult.expected - finalResult.value} lost!`}
              </text>
              <text x="55" y="109" textAnchor="middle" fill={finalResult.ok ? "#00d4ff55" : "#ef476f55"} fontSize="2.3">
                {finalResult.ok
                  ? "CAS retries handled conflicts without any lock"
                  : "Non-atomic increment lost updates under contention"}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Run Button */}
      <button
        onClick={running ? reset : runSimulation}
        style={{
          padding: "14px 44px",
          borderRadius: 12,
          border: "none",
          cursor: "pointer",
          fontFamily: "inherit",
          fontSize: 13,
          fontWeight: 800,
          letterSpacing: 2,
          textTransform: "uppercase",
          background: running
            ? "linear-gradient(135deg, #ef476f, #c1121f)"
            : "linear-gradient(135deg, #00d4ff, #7b2ff7)",
          color: "#fff",
          boxShadow: running ? "0 0 24px #ef476f44" : "0 0 24px #00d4ff44",
          transition: "all 0.3s",
          marginBottom: 20,
        }}
      >
        {running ? "⏹ STOP" : "▶ RUN SIMULATION"}
      </button>

      {/* Log */}
      <div style={{
        width: "100%",
        maxWidth: 720,
        background: "#0b0f1e",
        borderRadius: 16,
        border: "1px solid #1a2535",
        padding: 16,
        minHeight: 150,
      }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: "#1e2d40", marginBottom: 10, textTransform: "uppercase" }}>
          ▸ Execution Log
        </div>
        {log.length === 0 && (
          <div style={{ color: "#1e2d40", fontSize: 12 }}>Press RUN to start simulation...</div>
        )}
        {log.map((entry) => (
          <div key={entry.id} style={{
            fontSize: 12,
            color: logColors[entry.type],
            marginBottom: 5,
            display: "flex",
            gap: 8,
            animation: "fadeIn 0.3s ease",
          }}>
            <span style={{ color: "#1e2d40" }}>›</span>
            {entry.msg}
          </div>
        ))}
      </div>

      {/* CAS Explanation */}
      <div style={{
        width: "100%",
        maxWidth: 720,
        marginTop: 20,
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: 12,
      }}>
        {[
          { icon: "📖", title: "1. READ", desc: "Load current value from memory into register", color: "#00d4ff" },
          { icon: "⚖️", title: "2. COMPARE", desc: "Check if current == expected (single CPU instruction)", color: "#7b2ff7" },
          { icon: "✍️", title: "3. SWAP", desc: "If match: write new value. If not: retry from step 1", color: "#06d6a0" },
        ].map((item) => (
          <div key={item.title} style={{
            background: "#0b0f1e",
            border: `1px solid ${item.color}22`,
            borderRadius: 12,
            padding: "14px 12px",
            textAlign: "center",
          }}>
            <div style={{ fontSize: 22, marginBottom: 6 }}>{item.icon}</div>
            <div style={{ fontSize: 11, fontWeight: 800, color: item.color, marginBottom: 4, letterSpacing: 1 }}>{item.title}</div>
            <div style={{ fontSize: 10, color: "#3a5070", lineHeight: 1.5 }}>{item.desc}</div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div style={{
        display: "flex",
        gap: 20,
        marginTop: 20,
        flexWrap: "wrap",
        justifyContent: "center",
        fontSize: 11,
        color: "#4a6080",
      }}>
        {[
          { color: "#00d4ff", label: "CAS Success / Swap" },
          { color: "#ef476f", label: "CAS Fail / Retry" },
          { color: "#7b2ff7", label: "New value proposed" },
          { color: "#06d6a0", label: "Thread done" },
        ].map((item) => (
          <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: item.color }} />
            {item.label}
          </div>
        ))}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn { from { opacity:0; transform:translateX(-8px); } to { opacity:1; transform:translateX(0); } }
      `}</style>
    </div>
  );
}
