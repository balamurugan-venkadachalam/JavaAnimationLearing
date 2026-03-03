import { useState, useEffect, useRef } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function SynchronizedDiagram() {
  const [mode, setMode] = useState("without");
  const [running, setRunning] = useState(false);
  const [counter, setCounter] = useState(0);
  const [lockOwner, setLockOwner] = useState(null); // null | "A" | "B"
  const [threadAState, setThreadAState] = useState("idle"); // idle | waiting | running | done
  const [threadBState, setThreadBState] = useState("idle");
  const [threadAVal, setThreadAVal] = useState(null);
  const [threadBVal, setThreadBVal] = useState(null);
  const [log, setLog] = useState([]);
  const [packets, setPackets] = useState([]);
  const [finalResult, setFinalResult] = useState(null);
  const stopRef = useRef(false);
  const packetId = useRef(0);

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-7), { msg, type, id: Date.now() + Math.random() }]);

  const spawnPacket = (from, to, color, label) => {
    const id = packetId.current++;
    setPackets((p) => [...p, { id, from, to, color, label, progress: 0 }]);
    return id;
  };

  const animatePacket = async (id) => {
    for (let i = 0; i <= 100; i += 4) {
      if (stopRef.current) return;
      setPackets((p) => p.map((pk) => (pk.id === id ? { ...pk, progress: i } : pk)));
      await sleep(25);
    }
    setPackets((p) => p.filter((pk) => pk.id !== id));
  };

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setCounter(0);
    setLockOwner(null);
    setThreadAState("idle");
    setThreadBState("idle");
    setThreadAVal(null);
    setThreadBVal(null);
    setPackets([]);
    setLog([]);
    setFinalResult(null);
  };

  const runWithout = async () => {
    let shared = 0;
    addLog("Starting: 2 threads increment x 3 times each (expect x=6)", "info");
    await sleep(800);

    // Both read same value simultaneously
    setThreadAState("running");
    setThreadBState("running");
    addLog("Thread A & B both READ x=0 simultaneously", "warning");
    setThreadAVal(0);
    setThreadBVal(0);
    await sleep(1000);

    // Both increment locally
    addLog("Thread A: local copy 0 → 1", "warning");
    setThreadAVal(1);
    await sleep(500);
    addLog("Thread B: local copy 0 → 1 (same stale value!)", "warning");
    setThreadBVal(1);
    await sleep(700);

    // Both write back — last write wins
    addLog("Thread A writes x=1 to memory", "warning");
    setCounter(1); shared = 1;
    await sleep(500);
    addLog("Thread B writes x=1 to memory — overwrites Thread A!", "error");
    setCounter(1);
    await sleep(800);

    // Round 2
    addLog("Thread A reads x=1, increments to 2", "warning");
    setThreadAVal(2);
    await sleep(500);
    addLog("Thread B reads x=1, increments to 2 (stale again!)", "warning");
    setThreadBVal(2);
    await sleep(600);
    setCounter(2); shared = 2;
    await sleep(700);

    // Round 3
    addLog("Thread A reads x=2, increments to 3", "warning");
    setThreadAVal(3);
    setCounter(3);
    await sleep(600);
    addLog("Thread B reads x=2, increments to 3 — race condition!", "error");
    setThreadBVal(3);
    setCounter(3);
    await sleep(800);

    setThreadAState("done");
    setThreadBState("done");
    setFinalResult({ value: 3, expected: 6, ok: false });
    addLog("🐛 Final x=3 but expected x=6 — data lost due to race!", "error");
  };

  const runWith = async () => {
    let shared = 0;
    addLog("Starting: synchronized ensures mutual exclusion", "success");
    await sleep(800);

    for (let round = 1; round <= 6; round++) {
      if (stopRef.current) return;
      const thread = round % 2 === 1 ? "A" : "B";
      const other = thread === "A" ? "B" : "A";

      if (thread === "A") {
        setThreadAState("running");
        setThreadBState(round > 1 ? "waiting" : "idle");
      } else {
        setThreadBState("running");
        setThreadAState("waiting");
      }

      addLog(`Thread ${thread} acquires lock 🔒`, "success");
      setLockOwner(thread);
      await sleep(500);

      if (other === "A") setThreadAState("waiting");
      else setThreadBState("waiting");

      addLog(`Thread ${other} is BLOCKED — waiting for lock`, "info");
      await sleep(400);

      // read
      const readVal = shared;
      if (thread === "A") setThreadAVal(readVal);
      else setThreadBVal(readVal);
      addLog(`Thread ${thread} reads x=${readVal}`, "info");
      await sleep(400);

      // increment
      shared++;
      setCounter(shared);
      if (thread === "A") setThreadAVal(shared);
      else setThreadBVal(shared);
      addLog(`Thread ${thread} writes x=${shared} ✓`, "success");
      await sleep(400);

      // release
      setLockOwner(null);
      addLog(`Thread ${thread} releases lock 🔓`, "success");
      await sleep(350);
    }

    setThreadAState("done");
    setThreadBState("done");
    setFinalResult({ value: 6, expected: 6, ok: true });
    addLog("✅ Final x=6 — correct! Mutual exclusion preserved.", "success");
  };

  const runSimulation = async () => {
    stopRef.current = false;
    setRunning(true);
    setCounter(0);
    setLockOwner(null);
    setThreadAState("idle");
    setThreadBState("idle");
    setThreadAVal(null);
    setThreadBVal(null);
    setPackets([]);
    setLog([]);
    setFinalResult(null);

    if (mode === "without") await runWithout();
    else await runWith();

    setRunning(false);
  };

  useEffect(() => () => { stopRef.current = true; }, []);

  const stateColors = {
    idle: "#2a3a50",
    running: "#00f5a0",
    waiting: "#ffd166",
    done: "#4a90d9",
  };

  const stateLabel = {
    idle: "IDLE",
    running: "RUNNING",
    waiting: "BLOCKED",
    done: "DONE",
  };

  const logColors = { info: "#a0c4ff", warning: "#ffd166", error: "#ef476f", success: "#06d6a0" };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#080c18",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e0e6f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "32px 16px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 28 }}>
        <div style={{ fontSize: 10, letterSpacing: 6, color: "#2a3a50", marginBottom: 6, textTransform: "uppercase" }}>
          Java Concurrency
        </div>
        <h1 style={{
          fontSize: "clamp(26px, 5vw, 46px)",
          fontWeight: 800,
          margin: 0,
          background: "linear-gradient(135deg, #f7b731, #fc5c7d)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: -1,
        }}>
          synchronized
        </h1>
        <p style={{ color: "#2a3a50", fontSize: 12, marginTop: 6 }}>
          Mutual exclusion · Visibility · Atomicity
        </p>
      </div>

      {/* Toggle */}
      <div style={{
        display: "flex",
        gap: 0,
        marginBottom: 24,
        background: "#0d1321",
        borderRadius: 12,
        padding: 4,
        border: "1px solid #1e2d40",
      }}>
        {["without", "with"].map((m) => (
          <button key={m} onClick={() => { reset(); setMode(m); }} style={{
            padding: "10px 24px",
            borderRadius: 8,
            border: "none",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: 1,
            transition: "all 0.3s",
            background: mode === m
              ? m === "without" ? "linear-gradient(135deg, #ef476f, #c1121f)" : "linear-gradient(135deg, #f7b731, #fc5c7d)"
              : "transparent",
            color: mode === m ? "#fff" : "#4a6080",
          }}>
            {m === "without" ? "❌ WITHOUT" : "✅ WITH synchronized"}
          </button>
        ))}
      </div>

      {/* Code snippet */}
      <div style={{
        background: "#0d1321",
        border: `1px solid ${mode === "without" ? "#ef476f33" : "#f7b73133"}`,
        borderRadius: 10,
        padding: "10px 20px",
        marginBottom: 24,
        fontSize: 12,
        color: mode === "without" ? "#ef476f" : "#f7b731",
      }}>
        {mode === "without"
          ? "public void increment() { x++; }"
          : "public synchronized void increment() { x++; }"}
      </div>

      {/* Diagram */}
      <div style={{
        width: "100%",
        maxWidth: 700,
        background: "#0d1321",
        borderRadius: 20,
        border: "1px solid #1e2d40",
        padding: 20,
        marginBottom: 20,
      }}>
        <svg viewBox="0 0 100 110" style={{ width: "100%", height: "auto" }}>
          <defs>
            <pattern id="grid2" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#111827" strokeWidth="0.3" />
            </pattern>
            <filter id="glow">
              <feGaussianBlur stdDeviation="1.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <rect width="100" height="110" fill="url(#grid2)" />

          {/* Shared Object / Monitor */}
          <rect x="32" y="38" width="36" height="34" rx="4"
            fill="#0f1a0a"
            stroke={lockOwner ? "#f7b731" : "#1e3a1e"}
            strokeWidth={lockOwner ? "1.2" : "0.8"}
          />
          {lockOwner && (
            <rect x="32" y="38" width="36" height="34" rx="4"
              fill="none" stroke="#f7b73144" strokeWidth="3"
            >
              <animate attributeName="strokeWidth" values="3;5;3" dur="1s" repeatCount="indefinite" />
            </rect>
          )}
          <text x="50" y="49" textAnchor="middle" fill="#4a7a3a" fontSize="3">Shared Object</text>
          <text x="50" y="55" textAnchor="middle" fill="#f7b731" fontSize="3">Monitor Lock</text>

          {/* Counter display */}
          <rect x="38" y="58" width="24" height="10" rx="2" fill="#081408" stroke="#1a3a1a" strokeWidth="0.5" />
          <text x="50" y="63.5" textAnchor="middle" fill="#4a7a3a" fontSize="2.5">int x =</text>
          <text x="50" y="68" textAnchor="middle" fill={finalResult ? (finalResult.ok ? "#00f5a0" : "#ef476f") : "#f7b731"} fontSize="5" fontWeight="bold">{counter}</text>

          {/* Lock icon */}
          {lockOwner && (
            <text x="50" y="45" textAnchor="middle" fontSize="4" filter="url(#glow)">🔒</text>
          )}
          {!lockOwner && !running && (
            <text x="50" y="45" textAnchor="middle" fontSize="4">🔓</text>
          )}

          {/* Lock owner label */}
          {lockOwner && (
            <text x="50" y="77" textAnchor="middle" fill="#f7b731" fontSize="2.5" fontWeight="bold">
              Owned by Thread {lockOwner}
            </text>
          )}

          {/* Thread A */}
          <rect x="2" y="25" width="26" height="55" rx="3"
            fill="#0d1828"
            stroke={threadAState === "running" ? "#00f5a0" : threadAState === "waiting" ? "#ffd166" : "#1e2d40"}
            strokeWidth={threadAState === "running" ? "1.2" : "0.8"}
          />
          <text x="15" y="34" textAnchor="middle" fill="#4a90d9" fontSize="3" fontWeight="bold">THREAD A</text>

          {/* Thread A status */}
          <rect x="4" y="36" width="22" height="7" rx="1.5" fill={stateColors[threadAState] + "22"} stroke={stateColors[threadAState] + "66"} strokeWidth="0.4" />
          <text x="15" y="41" textAnchor="middle" fill={stateColors[threadAState]} fontSize="2.5" fontWeight="bold">{stateLabel[threadAState]}</text>

          {/* Thread A local val */}
          <rect x="4" y="46" width="22" height="12" rx="2" fill="#081428" stroke="#1e2d40" strokeWidth="0.5" />
          <text x="15" y="51" textAnchor="middle" fill="#2a4a70" fontSize="2.5">local x</text>
          <text x="15" y="56.5" textAnchor="middle" fill="#a0c4ff" fontSize="4" fontWeight="bold">
            {threadAVal !== null ? threadAVal : "-"}
          </text>

          {/* Thread A waiting indicator */}
          {threadAState === "waiting" && (
            <>
              <circle cx="15" cy="68" r="3" fill="#ffd16622" stroke="#ffd166" strokeWidth="0.5">
                <animate attributeName="r" values="2;4;2" dur="1s" repeatCount="indefinite" />
              </circle>
              <text x="15" y="69" textAnchor="middle" fill="#ffd166" fontSize="2.5">wait</text>
            </>
          )}

          {/* Thread B */}
          <rect x="72" y="25" width="26" height="55" rx="3"
            fill="#0d1828"
            stroke={threadBState === "running" ? "#fc5c7d" : threadBState === "waiting" ? "#ffd166" : "#1e2d40"}
            strokeWidth={threadBState === "running" ? "1.2" : "0.8"}
          />
          <text x="85" y="34" textAnchor="middle" fill="#4a90d9" fontSize="3" fontWeight="bold">THREAD B</text>

          <rect x="74" y="36" width="22" height="7" rx="1.5" fill={stateColors[threadBState] + "22"} stroke={stateColors[threadBState] + "66"} strokeWidth="0.4" />
          <text x="85" y="41" textAnchor="middle" fill={stateColors[threadBState]} fontSize="2.5" fontWeight="bold">{stateLabel[threadBState]}</text>

          <rect x="74" y="46" width="22" height="12" rx="2" fill="#081428" stroke="#1e2d40" strokeWidth="0.5" />
          <text x="85" y="51" textAnchor="middle" fill="#2a4a70" fontSize="2.5">local x</text>
          <text x="85" y="56.5" textAnchor="middle" fill="#a0c4ff" fontSize="4" fontWeight="bold">
            {threadBVal !== null ? threadBVal : "-"}
          </text>

          {threadBState === "waiting" && (
            <>
              <circle cx="85" cy="68" r="3" fill="#ffd16622" stroke="#ffd166" strokeWidth="0.5">
                <animate attributeName="r" values="2;4;2" dur="1s" repeatCount="indefinite" />
              </circle>
              <text x="85" y="69" textAnchor="middle" fill="#ffd166" fontSize="2.5">wait</text>
            </>
          )}

          {/* Arrows from threads to object */}
          {threadAState === "running" && (
            <line x1="28" y1="52" x2="32" y2="55" stroke="#00f5a0" strokeWidth="0.8" markerEnd="url(#arrow)">
              <animate attributeName="opacity" values="1;0.3;1" dur="0.8s" repeatCount="indefinite" />
            </line>
          )}
          {threadBState === "running" && (
            <line x1="72" y1="52" x2="68" y2="55" stroke="#fc5c7d" strokeWidth="0.8">
              <animate attributeName="opacity" values="1;0.3;1" dur="0.8s" repeatCount="indefinite" />
            </line>
          )}
          {threadAState === "waiting" && (
            <line x1="28" y1="55" x2="32" y2="55" stroke="#ffd166" strokeWidth="0.5" strokeDasharray="2,2" />
          )}
          {threadBState === "waiting" && (
            <line x1="72" y1="55" x2="68" y2="55" stroke="#ffd166" strokeWidth="0.5" strokeDasharray="2,2" />
          )}

          {/* Final result banner */}
          {finalResult && (
            <g>
              <rect x="10" y="88" width="80" height="16" rx="4"
                fill={finalResult.ok ? "#00f5a011" : "#ef476f11"}
                stroke={finalResult.ok ? "#00f5a0" : "#ef476f"}
                strokeWidth="0.8"
              />
              <text x="50" y="95" textAnchor="middle"
                fill={finalResult.ok ? "#00f5a0" : "#ef476f"}
                fontSize="3" fontWeight="bold">
                {finalResult.ok
                  ? `✅ x = ${finalResult.value} (expected ${finalResult.expected}) — CORRECT`
                  : `🐛 x = ${finalResult.value} (expected ${finalResult.expected}) — RACE CONDITION`}
              </text>
              <text x="50" y="101" textAnchor="middle" fill={finalResult.ok ? "#00f5a066" : "#ef476f66"} fontSize="2.3">
                {finalResult.ok ? "Mutual exclusion preserved all 6 increments" : "Lost updates due to interleaved execution"}
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Run Button */}
      <button
        onClick={running ? reset : runSimulation}
        style={{
          padding: "14px 40px",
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
            : "linear-gradient(135deg, #f7b731, #fc5c7d)",
          color: "#fff",
          boxShadow: running ? "0 0 20px #ef476f44" : "0 0 20px #f7b73144",
          transition: "all 0.3s",
          marginBottom: 20,
        }}
      >
        {running ? "⏹ STOP" : "▶ RUN SIMULATION"}
      </button>

      {/* Log */}
      <div style={{
        width: "100%",
        maxWidth: 700,
        background: "#0d1321",
        borderRadius: 16,
        border: "1px solid #1e2d40",
        padding: 16,
        minHeight: 150,
      }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: "#2a3a50", marginBottom: 10, textTransform: "uppercase" }}>
          ▸ Execution Log
        </div>
        {log.length === 0 && (
          <div style={{ color: "#2a3a50", fontSize: 12 }}>Press RUN to start simulation...</div>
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
            <span style={{ color: "#2a3a50" }}>›</span>
            {entry.msg}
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
          { color: "#00f5a0", label: "Thread A running" },
          { color: "#fc5c7d", label: "Thread B running" },
          { color: "#ffd166", label: "Blocked / Waiting" },
          { color: "#f7b731", label: "Lock acquired" },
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
