import { useState, useEffect, useRef } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function VolatileDiagram() {
  const [mode, setMode] = useState("without"); // "without" | "with"
  const [running, setRunning] = useState(false);
  const [threadACache, setThreadACache] = useState(0);
  const [threadBCache, setThreadBCache] = useState(0);
  const [mainMemory, setMainMemory] = useState(0);
  const [packets, setPackets] = useState([]);
  const [log, setLog] = useState([]);
  const [step, setStep] = useState(0);
  const stopRef = useRef(false);
  const packetId = useRef(0);

  const addLog = (msg, type = "info") => {
    setLog((l) => [...l.slice(-6), { msg, type, id: Date.now() + Math.random() }]);
  };

  const spawnPacket = (from, to, value, color) => {
    const id = packetId.current++;
    setPackets((p) => [...p, { id, from, to, value, color, progress: 0 }]);
    return id;
  };

  const animatePacket = async (id) => {
    for (let i = 0; i <= 100; i += 5) {
      if (stopRef.current) return;
      setPackets((p) => p.map((pk) => (pk.id === id ? { ...pk, progress: i } : pk)));
      await sleep(30);
    }
    setPackets((p) => p.filter((pk) => pk.id !== id));
  };

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setThreadACache(0);
    setThreadBCache(0);
    setMainMemory(0);
    setPackets([]);
    setLog([]);
    setStep(0);
  };

  const runSimulation = async () => {
    stopRef.current = false;
    setRunning(true);
    setThreadACache(0);
    setThreadBCache(0);
    setMainMemory(0);
    setPackets([]);
    setLog([]);

    if (mode === "without") {
      // Step 1: Both threads cache value
      addLog("Thread A & B read x=0 into local CPU cache", "info");
      setThreadACache(0);
      setThreadBCache(0);
      await sleep(1200);

      // Step 2: Thread A writes to its cache
      addLog("Thread A increments x → 1 (in local cache only)", "warning");
      setThreadACache(1);
      await sleep(1000);

      // Step 3: Thread B still sees 0
      addLog("⚠️ Thread B still sees x=0 — STALE DATA!", "error");
      await sleep(1200);

      // Step 4: Main memory not updated
      addLog("Main memory never updated — x stays 0", "error");
      await sleep(1000);

      addLog("🐛 BUG: Thread B operates on outdated value!", "error");
    } else {
      // With volatile
      addLog("volatile int x = 0 — all reads/writes go to main memory", "success");
      await sleep(1000);

      // Thread A reads from main memory
      const p1 = spawnPacket("main", "threadA", 0, "#00f5a0");
      await animatePacket(p1);
      setThreadACache(0);
      addLog("Thread A reads x=0 from main memory", "info");
      await sleep(600);

      // Thread A writes back
      setThreadACache(1);
      addLog("Thread A updates x=1 → write barrier flushes to main memory", "success");
      const p2 = spawnPacket("threadA", "main", 1, "#00f5a0");
      await animatePacket(p2);
      setMainMemory(1);
      await sleep(600);

      // Thread B reads fresh value
      addLog("Thread B reads x — load barrier forces read from main memory", "success");
      const p3 = spawnPacket("main", "threadB", 1, "#00c3ff");
      await animatePacket(p3);
      setThreadBCache(1);
      await sleep(600);

      addLog("✅ Thread B sees x=1 — CORRECT! No stale data.", "success");
    }

    setRunning(false);
  };

  useEffect(() => {
    return () => { stopRef.current = true; };
  }, []);

  const getPacketPos = (pk) => {
    const positions = {
      main: { x: 50, y: 50 },
      threadA: { x: 18, y: 50 },
      threadB: { x: 82, y: 50 },
    };
    const from = positions[pk.from];
    const to = positions[pk.to];
    const t = pk.progress / 100;
    return {
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    };
  };

  const logColors = { info: "#a0c4ff", warning: "#ffd166", error: "#ef476f", success: "#06d6a0" };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0e1a",
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      color: "#e0e6f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "32px 16px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 32 }}>
        <div style={{ fontSize: 11, letterSpacing: 6, color: "#4a5568", marginBottom: 8, textTransform: "uppercase" }}>
          Java Memory Model
        </div>
        <h1 style={{
          fontSize: "clamp(28px, 5vw, 48px)",
          fontWeight: 800,
          margin: 0,
          background: "linear-gradient(135deg, #00f5a0, #00c3ff)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: -1,
        }}>
          volatile Keyword
        </h1>
        <p style={{ color: "#4a6080", fontSize: 13, marginTop: 8 }}>
          Interactive visualization of visibility & memory barriers
        </p>
      </div>

      {/* Mode Toggle */}
      <div style={{
        display: "flex",
        gap: 0,
        marginBottom: 32,
        background: "#111827",
        borderRadius: 12,
        padding: 4,
        border: "1px solid #1e2d40",
      }}>
        {["without", "with"].map((m) => (
          <button key={m} onClick={() => { reset(); setMode(m); }} style={{
            padding: "10px 28px",
            borderRadius: 8,
            border: "none",
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: 13,
            fontWeight: 700,
            letterSpacing: 1,
            transition: "all 0.3s",
            background: mode === m
              ? m === "without" ? "linear-gradient(135deg, #ef476f, #c1121f)" : "linear-gradient(135deg, #00f5a0, #00c3ff)"
              : "transparent",
            color: mode === m ? "#0a0e1a" : "#4a6080",
          }}>
            {m === "without" ? "❌ WITHOUT volatile" : "✅ WITH volatile"}
          </button>
        ))}
      </div>

      {/* Code badge */}
      <div style={{
        background: "#111827",
        border: `1px solid ${mode === "without" ? "#ef476f44" : "#00f5a044"}`,
        borderRadius: 8,
        padding: "8px 20px",
        marginBottom: 28,
        fontSize: 13,
        color: mode === "without" ? "#ef476f" : "#00f5a0",
      }}>
        {mode === "without" ? "private int x = 0;" : "private volatile int x = 0;"}
      </div>

      {/* Main Diagram */}
      <div style={{
        width: "100%",
        maxWidth: 700,
        background: "#0d1321",
        borderRadius: 20,
        border: "1px solid #1e2d40",
        padding: 24,
        marginBottom: 24,
        position: "relative",
      }}>
        {/* SVG diagram */}
        <svg viewBox="0 0 100 100" style={{ width: "100%", height: "auto" }}>
          {/* Grid lines */}
          <defs>
            <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#1a2535" strokeWidth="0.3" />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#grid)" />

          {/* Connection lines */}
          {mode === "with" && (
            <>
              <line x1="18" y1="50" x2="42" y2="50" stroke="#00f5a022" strokeWidth="0.5" strokeDasharray="2,2" />
              <line x1="58" y1="50" x2="82" y2="50" stroke="#00c3ff22" strokeWidth="0.5" strokeDasharray="2,2" />
            </>
          )}
          {mode === "without" && (
            <>
              <line x1="18" y1="50" x2="42" y2="50" stroke="#ef476f11" strokeWidth="0.5" strokeDasharray="1,3" />
              <line x1="58" y1="50" x2="82" y2="50" stroke="#ef476f11" strokeWidth="0.5" strokeDasharray="1,3" />
            </>
          )}

          {/* Thread A Box */}
          <rect x="2" y="30" width="30" height="40" rx="3" fill="#0f1e32" stroke="#1e3a5f" strokeWidth="0.8" />
          <text x="17" y="39" textAnchor="middle" fill="#4a90d9" fontSize="3.5" fontWeight="bold">CPU THREAD A</text>
          <rect x="5" y="42" width="24" height="12" rx="2" fill="#0a1628" stroke="#1e3a5f" strokeWidth="0.5" />
          <text x="17" y="47.5" textAnchor="middle" fill="#7a9cc0" fontSize="2.8">L1 Cache</text>
          <text x="17" y="52" textAnchor="middle" fill="#a0c4ff" fontSize="4" fontWeight="bold">x = {threadACache}</text>
          {mode === "without" && threadACache !== threadBCache && threadACache > 0 && (
            <circle cx="29" cy="31" r="2" fill="#ef476f">
              <animate attributeName="r" values="2;3;2" dur="1s" repeatCount="indefinite" />
            </circle>
          )}

          {/* Main Memory Box */}
          <rect x="35" y="20" width="30" height="60" rx="3" fill="#0f2318" stroke={mode === "with" ? "#00f5a033" : "#1e2d1e"} strokeWidth="0.8" />
          <text x="50" y="31" textAnchor="middle" fill={mode === "with" ? "#00f5a0" : "#2a4a2a"} fontSize="3.5" fontWeight="bold">MAIN</text>
          <text x="50" y="36" textAnchor="middle" fill={mode === "with" ? "#00f5a0" : "#2a4a2a"} fontSize="3.5" fontWeight="bold">MEMORY</text>
          <rect x="38" y="42" width="24" height="20" rx="2" fill="#081a10" stroke={mode === "with" ? "#00f5a022" : "#1a2a1a"} strokeWidth="0.5" />
          <text x="50" y="50" textAnchor="middle" fill="#4a7a5a" fontSize="2.8">int x</text>
          <text x="50" y="57" textAnchor="middle" fill={mode === "with" ? "#00f5a0" : "#3a6a4a"} fontSize="5" fontWeight="bold">{mainMemory}</text>
          {mode === "with" && (
            <text x="50" y="74" textAnchor="middle" fill="#00f5a066" fontSize="2.5">volatile ⚡</text>
          )}

          {/* Thread B Box */}
          <rect x="68" y="30" width="30" height="40" rx="3" fill="#0f1e32" stroke="#1e3a5f" strokeWidth="0.8" />
          <text x="83" y="39" textAnchor="middle" fill="#4a90d9" fontSize="3.5" fontWeight="bold">CPU THREAD B</text>
          <rect x="71" y="42" width="24" height="12" rx="2" fill="#0a1628" stroke="#1e3a5f" strokeWidth="0.5" />
          <text x="83" y="47.5" textAnchor="middle" fill="#7a9cc0" fontSize="2.8">L1 Cache</text>
          <text x="83" y="52" textAnchor="middle" fill="#a0c4ff" fontSize="4" fontWeight="bold">x = {threadBCache}</text>

          {/* Stale indicator */}
          {mode === "without" && threadACache !== threadBCache && (
            <>
              <text x="83" y="60" textAnchor="middle" fill="#ef476f" fontSize="2.5">STALE!</text>
            </>
          )}

          {/* Animated packets */}
          {packets.map((pk) => {
            const pos = getPacketPos(pk);
            return (
              <g key={pk.id}>
                <circle cx={pos.x} cy={pos.y} r="2.5" fill={pk.color} opacity="0.9">
                </circle>
                <circle cx={pos.x} cy={pos.y} r="4" fill={pk.color} opacity="0.2" />
                <text x={pos.x} y={pos.y + 0.8} textAnchor="middle" fill="#0a0e1a" fontSize="2.5" fontWeight="bold">{pk.value}</text>
              </g>
            );
          })}

          {/* Barrier labels */}
          {mode === "with" && (
            <>
              <text x="29" y="28" textAnchor="middle" fill="#00f5a055" fontSize="2">store barrier</text>
              <text x="71" y="28" textAnchor="middle" fill="#00c3ff55" fontSize="2">load barrier</text>
            </>
          )}
          {mode === "without" && (
            <>
              <text x="29" y="28" textAnchor="middle" fill="#ef476f44" fontSize="2">no barrier</text>
              <text x="71" y="28" textAnchor="middle" fill="#ef476f44" fontSize="2">no barrier</text>
            </>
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
          fontSize: 14,
          fontWeight: 800,
          letterSpacing: 2,
          textTransform: "uppercase",
          background: running
            ? "linear-gradient(135deg, #ef476f, #c1121f)"
            : "linear-gradient(135deg, #00f5a0, #00c3ff)",
          color: "#0a0e1a",
          boxShadow: running ? "0 0 20px #ef476f44" : "0 0 20px #00f5a044",
          transition: "all 0.3s",
          marginBottom: 24,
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
        minHeight: 140,
      }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: "#2a3a50", marginBottom: 12, textTransform: "uppercase" }}>
          ▸ Execution Log
        </div>
        {log.length === 0 && (
          <div style={{ color: "#2a3a50", fontSize: 12 }}>Press RUN to start simulation...</div>
        )}
        {log.map((entry) => (
          <div key={entry.id} style={{
            fontSize: 12,
            color: logColors[entry.type] || "#a0c4ff",
            marginBottom: 6,
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            animation: "fadeIn 0.3s ease",
          }}>
            <span style={{ color: "#2a3a50", flexShrink: 0 }}>›</span>
            {entry.msg}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div style={{
        display: "flex",
        gap: 24,
        marginTop: 24,
        flexWrap: "wrap",
        justifyContent: "center",
        fontSize: 11,
        color: "#4a6080",
      }}>
        {[
          { color: "#00f5a0", label: "Store Barrier (write flush)" },
          { color: "#00c3ff", label: "Load Barrier (cache invalidate)" },
          { color: "#ef476f", label: "Stale / Race Condition" },
        ].map((item) => (
          <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: item.color }} />
            {item.label}
          </div>
        ))}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn { from { opacity: 0; transform: translateX(-8px); } to { opacity: 1; transform: translateX(0); } }
      `}</style>
    </div>
  );
}
