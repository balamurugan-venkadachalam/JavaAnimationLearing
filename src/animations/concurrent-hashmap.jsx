import { useState, useRef, useCallback, useEffect } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SEGMENT_COUNT = 4;
const BUCKETS_PER_SEGMENT = 4;

function javaHash(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  return h;
}
function segmentIdx(key) {
  const h = javaHash(key);
  return ((h ^ (h >>> 16)) & 0x7fffffff) % SEGMENT_COUNT;
}
function bucketIdx(key) {
  const h = javaHash(key);
  return ((h ^ (h >>> 16)) & 0x7fffffff) % BUCKETS_PER_SEGMENT;
}

const THREAD_META = [
  { id: 0, name: "T-1", color: "#f43f5e", op: "put", key: "name",    val: "Alice" },
  { id: 1, name: "T-2", color: "#22d3ee", op: "put", key: "city",    val: "NYC"   },
  { id: 2, name: "T-3", color: "#4ade80", op: "put", key: "lang",    val: "Java"  },
  { id: 3, name: "T-4", color: "#facc15", op: "put", key: "role",    val: "Dev"   },
  { id: 4, name: "T-5", color: "#a78bfa", op: "put", key: "email",   val: "a@b.c" },
  { id: 5, name: "T-6", color: "#fb923c", op: "put", key: "country", val: "USA"   },
  { id: 6, name: "T-7", color: "#34d399", op: "get", key: "name",    val: null    },
  { id: 7, name: "T-8", color: "#f472b6", op: "put", key: "age",     val: "30"    },
];

const NODE_COLORS = ["#f43f5e","#22d3ee","#4ade80","#facc15","#a78bfa","#fb923c","#34d399","#f472b6","#60a5fa","#fbbf24"];

const PHASES = {
  idle:     "#2a3a50",
  hash:     "#facc15",
  segment:  "#22d3ee",
  lock:     "#f43f5e",
  cas:      "#fb923c",
  traverse: "#818cf8",
  insert:   "#4ade80",
  update:   "#e879f9",
  unlock:   "#64748b",
  get:      "#4ade80",
  conflict: "#ef4444",
  volatile: "#facc15",
};

export default function ConcurrentHashMap() {
  const [segments, setSegments] = useState(
    Array.from({ length: SEGMENT_COUNT }, (_, si) => ({
      id: si,
      locked: false,
      lockOwner: null,
      buckets: Array.from({ length: BUCKETS_PER_SEGMENT }, () => []),
      waitQueue: [],
    }))
  );
  const [threads, setThreads] = useState(
    THREAD_META.map((t) => ({ ...t, state: "idle", phase: "idle", segTarget: null, bucketTarget: null, casState: null }))
  );
  const [log, setLog]           = useState([]);
  const [running, setRunning]   = useState(false);
  const [speed, setSpeed]       = useState(1);
  const [stats, setStats]       = useState({ puts: 0, gets: 0, locks: 0, cas: 0, conflicts: 0, size: 0 });
  const [activeSegment, setActiveSegment] = useState(null);
  const [casFlash, setCasFlash] = useState(null);
  const [view, setView]         = useState("main"); // main | compare | internals
  const stopRef   = useRef(false);
  const segsRef   = useRef(segments);
  const colorIdx  = useRef(0);
  const colorMap  = useRef({});

  const T = useCallback((ms) => ms / speed, [speed]);

  useEffect(() => { segsRef.current = segments; }, [segments]);

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-10), { msg, type, id: Date.now() + Math.random() }]);

  const getColor = (key) => {
    if (!colorMap.current[key]) {
      colorMap.current[key] = NODE_COLORS[colorIdx.current % NODE_COLORS.length];
      colorIdx.current++;
    }
    return colorMap.current[key];
  };

  const setThread = (id, patch) =>
    setThreads((ts) => ts.map((t) => t.id === id ? { ...t, ...patch } : t));

  const reset = () => {
    stopRef.current = true;
    setSegments(Array.from({ length: SEGMENT_COUNT }, (_, si) => ({
      id: si, locked: false, lockOwner: null,
      buckets: Array.from({ length: BUCKETS_PER_SEGMENT }, () => []),
      waitQueue: [],
    })));
    setThreads(THREAD_META.map((t) => ({ ...t, state: "idle", phase: "idle", segTarget: null, bucketTarget: null, casState: null })));
    setLog([]);
    setRunning(false);
    setStats({ puts: 0, gets: 0, locks: 0, cas: 0, conflicts: 0, size: 0 });
    setActiveSegment(null);
    setCasFlash(null);
    colorIdx.current = 0;
    colorMap.current = {};
  };

  // ── Run single thread op ────────────────────────────────────────────────
  const runThreadOp = async (thread) => {
    if (stopRef.current) return;
    const { id, name, color, op, key, val } = thread;
    const si = segmentIdx(key);
    const bi = bucketIdx(key);

    setThread(id, { state: "active", phase: "hash", segTarget: null, bucketTarget: null });
    addLog(`${name}: ${op}("${key}"${val ? `,"${val}"` : ""}) → hash → seg[${si}]`, "hash");
    await sleep(T(600));
    if (stopRef.current) return;

    setThread(id, { phase: "segment", segTarget: si });
    await sleep(T(500));
    if (stopRef.current) return;

    if (op === "get") {
      // GET: lock-free, volatile read
      setThread(id, { phase: "volatile" });
      addLog(`${name}: GET → volatile read (no lock!) from seg[${si}].bucket[${bi}]`, "volatile");
      setActiveSegment(si);
      await sleep(T(700));
      if (stopRef.current) return;

      const segs = segsRef.current;
      const chain = segs[si].buckets[bi];
      const found = chain.find((n) => n.key === key);
      setThread(id, { phase: "get", state: "done" });
      addLog(`${name}: ✅ GET "${key}" → "${found ? found.value : "null"}" (volatile, no lock)`, "get");
      setStats((s) => ({ ...s, gets: s.gets + 1 }));
      await sleep(T(500));
      setThread(id, { state: "done", phase: "idle" });
      return;
    }

    // PUT: try CAS first (empty bucket), else acquire segment lock
    setThread(id, { phase: "cas", segTarget: si, bucketTarget: bi });
    setActiveSegment(si);

    const segs = segsRef.current;
    const chain = segs[si].buckets[bi];
    const isLockFree = chain.length === 0;

    if (isLockFree) {
      // CAS path
      setCasFlash({ seg: si, bucket: bi, color });
      addLog(`${name}: bucket empty → CAS insert (lock-free!) seg[${si}].bucket[${bi}]`, "cas");
      setStats((s) => ({ ...s, cas: s.cas + 1 }));
      await sleep(T(700));
      setCasFlash(null);
      if (stopRef.current) return;

      const nodeColor = getColor(key);
      setSegments((prev) =>
        prev.map((seg, si2) =>
          si2 !== si ? seg : {
            ...seg,
            buckets: seg.buckets.map((bkt, bi2) =>
              bi2 !== bi ? bkt : [...bkt, { key, value: val, color: nodeColor, id: Date.now() + Math.random() }]
            ),
          }
        )
      );
      setStats((s) => ({ ...s, puts: s.puts + 1, size: s.size + 1 }));
      setThread(id, { phase: "insert", state: "done" });
      addLog(`${name}: ✅ CAS success → "${key}":"${val}" inserted (no lock acquired)`, "insert");

    } else {
      // Lock path
      setThread(id, { phase: "lock" });

      // Check if segment already locked → conflict
      if (segsRef.current[si].locked) {
        setThread(id, { phase: "conflict" });
        addLog(`${name}: ⚡ seg[${si}] LOCKED by ${segsRef.current[si].lockOwner} → ${name} waiting...`, "conflict");
        setStats((s) => ({ ...s, conflicts: s.conflicts + 1 }));
        setSegments((prev) => prev.map((seg, i) => i === si ? { ...seg, waitQueue: [...seg.waitQueue, name] } : seg));
        // spin wait
        let waited = 0;
        while (segsRef.current[si].locked && waited < 20 && !stopRef.current) {
          await sleep(T(200));
          waited++;
        }
        setSegments((prev) => prev.map((seg, i) => i === si ? { ...seg, waitQueue: seg.waitQueue.filter((n) => n !== name) } : seg));
      }

      // Acquire lock
      setSegments((prev) => prev.map((seg, i) => i === si ? { ...seg, locked: true, lockOwner: name } : seg));
      setStats((s) => ({ ...s, locks: s.locks + 1 }));
      addLog(`${name}: 🔒 acquired lock on seg[${si}] — other threads BLOCKED`, "lock");
      await sleep(T(600));
      if (stopRef.current) return;

      setThread(id, { phase: "traverse" });
      const chain2 = segsRef.current[si].buckets[bi];
      addLog(`${name}: traversing chain [${chain2.map((n) => `"${n.key}"`).join("→")}]`, "traverse");
      await sleep(T(500));

      const nodeColor = getColor(key);
      const existIdx = chain2.findIndex((n) => n.key === key);
      if (existIdx !== -1) {
        setSegments((prev) =>
          prev.map((seg, si2) =>
            si2 !== si ? seg : {
              ...seg,
              buckets: seg.buckets.map((bkt, bi2) =>
                bi2 !== bi ? bkt : bkt.map((n) => n.key === key ? { ...n, value: val } : n)
              ),
            }
          )
        );
        setThread(id, { phase: "update" });
        addLog(`${name}: updated "${key}" → "${val}"`, "update");
      } else {
        setSegments((prev) =>
          prev.map((seg, si2) =>
            si2 !== si ? seg : {
              ...seg,
              buckets: seg.buckets.map((bkt, bi2) =>
                bi2 !== bi ? bkt : [...bkt, { key, value: val, color: nodeColor, id: Date.now() + Math.random() }]
              ),
            }
          )
        );
        setStats((s) => ({ ...s, puts: s.puts + 1, size: s.size + 1 }));
        setThread(id, { phase: "insert" });
        addLog(`${name}: ✅ inserted "${key}":"${val}" in seg[${si}]`, "insert");
      }

      await sleep(T(500));

      // Release lock
      setSegments((prev) => prev.map((seg, i) => i === si ? { ...seg, locked: false, lockOwner: null } : seg));
      setThread(id, { phase: "unlock", state: "done" });
      addLog(`${name}: 🔓 released lock on seg[${si}]`, "unlock");
    }

    await sleep(T(300));
    setThread(id, { state: "done", phase: "idle" });
    setActiveSegment(null);
  };

  const runAll = async () => {
    stopRef.current = false;
    setRunning(true);
    reset();
    await sleep(200);
    stopRef.current = false;
    addLog("ConcurrentHashMap created — 4 segments, striped locking", "insert");
    await sleep(T(600));

    // Run threads in overlapping waves to show concurrency
    const wave1 = THREAD_META.slice(0, 4);
    const wave2 = THREAD_META.slice(4);

    // Start wave1 all at once (concurrently)
    addLog("🚀 Wave 1: 4 threads fire concurrently!", "cas");
    await Promise.all(wave1.map((t, i) =>
      sleep(T(i * 150)).then(() => runThreadOp(t))
    ));

    if (stopRef.current) return setRunning(false);
    await sleep(T(400));

    addLog("🚀 Wave 2: 4 more threads — some hit same segments!", "conflict");
    await Promise.all(wave2.map((t, i) =>
      sleep(T(i * 200)).then(() => runThreadOp(t))
    ));

    if (!stopRef.current) addLog("✅ All 8 threads complete — zero data corruption!", "insert");
    setRunning(false);
  };

  const phaseColor = (p) => PHASES[p] || PHASES.idle;

  const logColors = {
    hash: "#facc15", segment: "#22d3ee", lock: "#f43f5e", cas: "#fb923c",
    traverse: "#818cf8", insert: "#4ade80", update: "#e879f9", unlock: "#64748b",
    get: "#4ade80", conflict: "#ef4444", volatile: "#facc15", info: "#64748b",
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#03050c",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "24px 12px",
    }}>

      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 18 }}>
        <div style={{ fontSize: 9, letterSpacing: 6, color: "#1a2535", marginBottom: 4, textTransform: "uppercase" }}>Java Concurrency</div>
        <h1 style={{
          fontSize: "clamp(18px, 4vw, 36px)", fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #22d3ee, #4ade80, #facc15)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>ConcurrentHashMap</h1>
        <p style={{ color: "#1a3050", fontSize: 10, marginTop: 4 }}>
          Segment Locking · CAS · Volatile Reads · Lock Striping
        </p>
      </div>

      {/* View tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "#0a0d1a", borderRadius: 10, padding: 4, border: "1px solid #1a2535" }}>
        {[["main","⚡ Live Demo"],["compare","⚖️ vs HashMap"],["internals","🔬 Internals"]].map(([v, l]) => (
          <button key={v} onClick={() => setView(v)} style={{
            padding: "7px 16px", borderRadius: 7, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 10, fontWeight: 700,
            background: view === v ? "#1e3050" : "transparent",
            color: view === v ? "#22d3ee" : "#2a3a50",
          }}>{l}</button>
        ))}
      </div>

      {/* ── MAIN VIEW ── */}
      {view === "main" && (<>

        {/* Stats */}
        <div style={{ display: "flex", gap: 6, marginBottom: 14, width: "100%", maxWidth: 820 }}>
          {[
            { l: "Size",      v: stats.size,      c: "#4ade80" },
            { l: "puts",      v: stats.puts,      c: "#22d3ee" },
            { l: "gets",      v: stats.gets,       c: "#a78bfa" },
            { l: "CAS ops",   v: stats.cas,        c: "#fb923c" },
            { l: "Conflicts", v: stats.conflicts,  c: "#ef4444" },
            { l: "Locks",     v: stats.locks,      c: "#f43f5e" },
          ].map((s) => (
            <div key={s.l} style={{ flex: 1, background: "#0a0d1a", border: `1px solid ${s.c}22`, borderRadius: 8, padding: "6px 4px", textAlign: "center" }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: s.c }}>{s.v}</div>
              <div style={{ fontSize: 8, color: "#2a3a50", marginTop: 1 }}>{s.l}</div>
            </div>
          ))}
        </div>

        {/* Main diagram: threads + segments */}
        <div style={{ width: "100%", maxWidth: 820, display: "flex", gap: 12, marginBottom: 14 }}>

          {/* Threads panel */}
          <div style={{ width: 130, flexShrink: 0 }}>
            <div style={{ fontSize: 8, color: "#1a2535", letterSpacing: 3, marginBottom: 8, textTransform: "uppercase" }}>Threads</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              {threads.map((t) => (
                <div key={t.id} style={{
                  background: "#0a0d1a",
                  border: `1px solid ${t.state === "active" ? t.color : t.state === "done" ? t.color + "44" : "#1a2535"}`,
                  borderRadius: 8, padding: "6px 8px",
                  transition: "border-color 0.3s",
                  boxShadow: t.state === "active" ? `0 0 10px ${t.color}33` : "none",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
                    <div style={{ width: 7, height: 7, borderRadius: "50%", background: t.state === "active" ? t.color : t.state === "done" ? t.color + "66" : "#1a2535",
                      boxShadow: t.state === "active" ? `0 0 6px ${t.color}` : "none" }} />
                    <span style={{ fontSize: 9, color: t.state === "idle" ? "#2a3a50" : t.color, fontWeight: 800 }}>{t.name}</span>
                    <span style={{ fontSize: 7, color: "#2a3a50", marginLeft: "auto" }}>{t.op.toUpperCase()}</span>
                  </div>
                  <div style={{ fontSize: 8, color: phaseColor(t.phase), fontWeight: t.phase !== "idle" ? 700 : 400 }}>
                    {t.phase === "idle" ? t.state === "done" ? "✓ done" : "waiting" : t.phase + "()"}
                  </div>
                  {t.segTarget !== null && (
                    <div style={{ fontSize: 7, color: "#22d3ee66", marginTop: 1 }}>→ seg[{t.segTarget}]</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Arrow */}
          <div style={{ display: "flex", alignItems: "center", color: "#22d3ee33", fontSize: 18 }}>→</div>

          {/* Segments */}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 8, color: "#1a2535", letterSpacing: 3, marginBottom: 8, textTransform: "uppercase" }}>
              Segments (Striped Locks)
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {segments.map((seg) => (
                <div key={seg.id} style={{
                  background: "#080c18",
                  border: `1.5px solid ${seg.locked ? "#f43f5e" : "#1a2535"}`,
                  borderRadius: 12, padding: 10,
                  boxShadow: seg.locked ? "0 0 16px #f43f5e33" : "none",
                  transition: "all 0.3s",
                  position: "relative",
                }}>
                  {/* Segment header */}
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                    <div style={{ fontSize: 9, color: seg.locked ? "#f43f5e" : "#22d3ee", fontWeight: 800 }}>
                      Seg[{seg.id}]
                    </div>
                    {seg.locked ? (
                      <div style={{ fontSize: 8, padding: "1px 6px", borderRadius: 4, background: "#f43f5e22", border: "1px solid #f43f5e44", color: "#f43f5e" }}>
                        🔒 {seg.lockOwner}
                      </div>
                    ) : (
                      <div style={{ fontSize: 8, padding: "1px 6px", borderRadius: 4, background: "#4ade8011", border: "1px solid #4ade8022", color: "#4ade8066" }}>
                        🔓 free
                      </div>
                    )}
                    {seg.waitQueue.length > 0 && (
                      <div style={{ fontSize: 7, color: "#facc15", marginLeft: "auto" }}>
                        ⏳{seg.waitQueue.join(",")}
                      </div>
                    )}
                  </div>

                  {/* Buckets */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    {seg.buckets.map((chain, bi) => {
                      const isFlash = casFlash && casFlash.seg === seg.id && casFlash.bucket === bi;
                      return (
                        <div key={bi} style={{ display: "flex", alignItems: "flex-start", gap: 4 }}>
                          <div style={{
                            width: 22, height: 22, flexShrink: 0,
                            background: isFlash ? casFlash.color + "33" : "#04080f",
                            border: `1px solid ${isFlash ? casFlash.color : "#1a2535"}`,
                            borderRadius: 4, fontSize: 7, color: isFlash ? casFlash.color : "#1a2535",
                            display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800,
                            transition: "all 0.3s",
                            boxShadow: isFlash ? `0 0 8px ${casFlash.color}66` : "none",
                          }}>
                            {bi}
                          </div>
                          <div style={{ display: "flex", gap: 2, flex: 1, flexWrap: "wrap" }}>
                            {chain.length === 0
                              ? <div style={{ fontSize: 7, color: "#1a2535", marginTop: 5 }}>∅</div>
                              : chain.map((node, ni) => (
                                <div key={node.id} style={{ display: "flex", alignItems: "center", gap: 1 }}>
                                  <div style={{
                                    background: node.color + "18", border: `1px solid ${node.color}55`,
                                    borderRadius: 5, padding: "2px 5px",
                                    animation: "popIn 0.3s ease",
                                  }}>
                                    <div style={{ fontSize: 7, color: node.color, fontWeight: 800 }}>{node.key}</div>
                                    <div style={{ fontSize: 6, color: node.color + "88" }}>{node.value}</div>
                                  </div>
                                  {ni < chain.length - 1 && <span style={{ fontSize: 7, color: "#818cf844" }}>→</span>}
                                </div>
                              ))
                            }
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* CAS flash overlay */}
                  {casFlash && casFlash.seg === seg.id && (
                    <div style={{
                      position: "absolute", inset: 0, borderRadius: 12,
                      background: `radial-gradient(ellipse at center, ${casFlash.color}18, transparent 70%)`,
                      pointerEvents: "none", animation: "pulse 0.5s ease infinite",
                    }}>
                      <div style={{ position: "absolute", top: 4, right: 8, fontSize: 9, color: casFlash.color, fontWeight: 800 }}>
                        ⚡ CAS
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ width: "100%", maxWidth: 820, display: "flex", gap: 8, marginBottom: 12, alignItems: "center" }}>
          <button onClick={running ? reset : runAll} style={{
            flex: 1, padding: "12px", borderRadius: 10, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 12, fontWeight: 800, letterSpacing: 1,
            background: running ? "linear-gradient(135deg,#ef4444,#991b1b)" : "linear-gradient(135deg,#22d3ee,#4ade80)",
            color: "#000", boxShadow: running ? "0 0 20px #ef444444" : "0 0 20px #22d3ee44",
          }}>{running ? "⏹ STOP" : "▶ RUN — 8 Concurrent Threads"}</button>
          <button onClick={reset} style={{ padding: "12px 16px", borderRadius: 10, border: "1px solid #1a2535", background: "#0a0d1a", color: "#4a6080", cursor: "pointer", fontFamily: "inherit", fontSize: 10 }}>RESET</button>
          <div style={{ display: "flex", alignItems: "center", gap: 6, background: "#0a0d1a", border: "1px solid #1a2535", borderRadius: 10, padding: "8px 12px" }}>
            <span style={{ fontSize: 9, color: "#2a3a50" }}>SPEED</span>
            {[{v:0.4,l:"🐢"},{v:1,l:"🚶"},{v:2,l:"🚀"}].map((s) => (
              <button key={s.v} onClick={() => setSpeed(s.v)} style={{
                padding: "3px 8px", borderRadius: 5, border: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 9, fontWeight: 700,
                background: speed === s.v ? "#22d3ee22" : "transparent",
                color: speed === s.v ? "#22d3ee" : "#2a3a50",
                border: `1px solid ${speed === s.v ? "#22d3ee44" : "transparent"}`,
              }}>{s.l}</button>
            ))}
          </div>
        </div>

        {/* Log */}
        <div style={{ width: "100%", maxWidth: 820, background: "#080c18", borderRadius: 12, border: "1px solid #1a2535", padding: 12, minHeight: 120 }}>
          <div style={{ fontSize: 9, letterSpacing: 4, color: "#1a2535", marginBottom: 8, textTransform: "uppercase" }}>▸ Thread Activity Log</div>
          {log.length === 0 && <div style={{ color: "#1a2535", fontSize: 10 }}>Press RUN to fire 8 concurrent threads...</div>}
          {log.map((entry) => (
            <div key={entry.id} style={{ fontSize: 10, color: logColors[entry.type] || "#64748b", marginBottom: 3, display: "flex", gap: 6, animation: "fadeIn 0.2s ease" }}>
              <span style={{ color: "#1a2535" }}>›</span>{entry.msg}
            </div>
          ))}
        </div>
      </>)}

      {/* ── COMPARE VIEW ── */}
      {view === "compare" && (
        <div style={{ width: "100%", maxWidth: 820 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
            {[
              {
                title: "HashMap", color: "#f43f5e", icon: "⚠️",
                rows: [
                  ["Thread Safety", "❌ Not thread-safe"],
                  ["Read Strategy", "No sync — data races possible"],
                  ["Write Strategy", "No sync — lost updates!"],
                  ["Null Keys", "✅ 1 null key allowed"],
                  ["Performance", "🚀 Fastest (single thread)"],
                  ["Iteration", "⚠️ ConcurrentModificationException"],
                  ["Use Case", "Single-threaded only"],
                ],
              },
              {
                title: "ConcurrentHashMap", color: "#22d3ee", icon: "✅",
                rows: [
                  ["Thread Safety", "✅ Fully thread-safe"],
                  ["Read Strategy", "Lock-free volatile reads (Java 8+)"],
                  ["Write Strategy", "CAS for empty buckets, else bin lock"],
                  ["Null Keys", "❌ NullPointerException"],
                  ["Performance", "⚡ Near HashMap speed under concurrency"],
                  ["Iteration", "✅ Weakly consistent iterator"],
                  ["Use Case", "Multi-threaded read/write workloads"],
                ],
              },
            ].map((card) => (
              <div key={card.title} style={{ background: "#0a0d1a", border: `1px solid ${card.color}33`, borderRadius: 14, padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                  <span style={{ fontSize: 20 }}>{card.icon}</span>
                  <span style={{ fontSize: 14, fontWeight: 800, color: card.color }}>{card.title}</span>
                </div>
                {card.rows.map(([label, val]) => (
                  <div key={label} style={{ display: "flex", gap: 8, marginBottom: 8, fontSize: 10 }}>
                    <div style={{ width: 100, flexShrink: 0, color: "#2a3a50" }}>{label}</div>
                    <div style={{ color: "#64748b" }}>{val}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Synchronized vs Concurrent */}
          <div style={{ background: "#0a0d1a", border: "1px solid #1a2535", borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 11, color: "#facc15", fontWeight: 800, marginBottom: 12 }}>⚡ Evolution of Thread-Safe Maps</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
              {[
                { name: "Hashtable", color: "#ef4444", era: "Java 1.0", desc: "Every method synchronized on 'this'. All threads block each other. Very slow." },
                { name: "Collections.synchronizedMap()", color: "#fb923c", era: "Java 1.2", desc: "Wraps HashMap with synchronized block. Still one lock = full contention." },
                { name: "ConcurrentHashMap", color: "#22d3ee", era: "Java 5+", desc: "Segment/bin locking + CAS + volatile reads. Near lock-free performance." },
              ].map((item) => (
                <div key={item.name} style={{ background: "#080c18", border: `1px solid ${item.color}33`, borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 9, color: item.color + "88", marginBottom: 4 }}>{item.era}</div>
                  <div style={{ fontSize: 10, color: item.color, fontWeight: 800, marginBottom: 6 }}>{item.name}</div>
                  <div style={{ fontSize: 9, color: "#2a3a50", lineHeight: 1.6 }}>{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── INTERNALS VIEW ── */}
      {view === "internals" && (
        <div style={{ width: "100%", maxWidth: 820 }}>
          {/* Java 8+ flow */}
          <div style={{ marginBottom: 16, background: "#0a0d1a", border: "1px solid #1a2535", borderRadius: 14, padding: 16 }}>
            <div style={{ fontSize: 11, color: "#22d3ee", fontWeight: 800, marginBottom: 12 }}>Java 8+ put() Flow</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[
                { step: "1", label: "Compute Hash", desc: "spread(key.hashCode())", color: "#facc15" },
                { step: "2", label: "Find Bin", desc: "(n-1) & hash", color: "#fb923c" },
                { step: "3", label: "Bin Empty?", desc: "CAS insert (lock-free!)", color: "#4ade80" },
                { step: "4", label: "Bin has nodes", desc: "synchronized(bin head)", color: "#f43f5e" },
                { step: "5", label: "Traverse Chain", desc: "Walk LinkedList / TreeNode", color: "#818cf8" },
                { step: "6", label: "Insert/Update", desc: "Append or update value", color: "#22d3ee" },
                { step: "7", label: "treeifyBin?", desc: "if binCount ≥ 8 → TreeNode", color: "#e879f9" },
              ].map((s, i) => (
                <div key={s.step} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <div style={{ background: s.color + "18", border: `1px solid ${s.color}44`, borderRadius: 8, padding: "8px 10px", minWidth: 90 }}>
                    <div style={{ fontSize: 8, color: s.color + "88", marginBottom: 3 }}>STEP {s.step}</div>
                    <div style={{ fontSize: 9, color: s.color, fontWeight: 800 }}>{s.label}</div>
                    <div style={{ fontSize: 8, color: "#2a3a50", marginTop: 2 }}>{s.desc}</div>
                  </div>
                  {i < 6 && <div style={{ color: "#1a2535", fontSize: 12 }}>→</div>}
                </div>
              ))}
            </div>
          </div>

          {/* Key mechanisms */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 10, marginBottom: 14 }}>
            {[
              { title: "⚡ CAS (Compare-And-Swap)", color: "#fb923c",
                code: `// Java 8+ ConcurrentHashMap\nif (casTabAt(tab, i, null,\n  new Node(hash, key, val)))\n  break; // inserted lock-free!`,
                desc: "If the target bin is null, CAS atomically sets it without acquiring any lock. Most inserts in low-contention maps take this fast path." },
              { title: "🔒 Bin-Level Locking", color: "#f43f5e",
                code: `synchronized (f) {\n  // f = first node in bin\n  // only this bin is locked\n  // other bins run freely!\n}`,
                desc: "Java 8 dropped Segment locking. Instead it locks only the head node of the affected bin. Much finer granularity than Hashtable." },
              { title: "📖 Volatile Reads", color: "#facc15",
                code: `// get() — completely lock-free\nNode[] tab = table; // volatile\nNode e = tabAt(tab, (n-1)&h);\nwhile (e != null) {\n  if (e.key == key) return e.val;\n  e = e.next;\n}`,
                desc: "All reads are lock-free. The table array and node values are volatile, so readers always see the latest committed writes." },
              { title: "🌲 Tree Bins (Java 8)", color: "#a78bfa",
                code: `// When chain length ≥ 8:\nTreeNode<K,V> root;\n// Red-Black Tree\n// get/put: O(log n)\n// vs linked list O(n)`,
                desc: "When a bin's chain reaches 8 nodes (pathological hash collisions), it converts to a Red-Black Tree giving O(log n) worst case." },
            ].map((card) => (
              <div key={card.title} style={{ background: "#0a0d1a", border: `1px solid ${card.color}22`, borderRadius: 12, padding: 12 }}>
                <div style={{ fontSize: 10, color: card.color, fontWeight: 800, marginBottom: 6 }}>{card.title}</div>
                <div style={{ fontSize: 9, color: "#2a3a50", lineHeight: 1.6, marginBottom: 8 }}>{card.desc}</div>
                <pre style={{ margin: 0, fontSize: 8, color: card.color + "aa", background: "#04060e", borderRadius: 6, padding: "8px 10px", lineHeight: 1.7, overflow: "hidden" }}>{card.code}</pre>
              </div>
            ))}
          </div>

          {/* Size counting */}
          <div style={{ background: "#0a0d1a", border: "1px solid #22d3ee22", borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 10, color: "#22d3ee", fontWeight: 800, marginBottom: 6 }}>📊 Size Counting — LongAdder Pattern</div>
            <div style={{ fontSize: 9, color: "#2a3a50", lineHeight: 1.8 }}>
              ConcurrentHashMap doesn't use a single <span style={{ color: "#facc15" }}>volatile int size</span> (CAS contention!).
              Instead it uses a <span style={{ color: "#4ade80" }}>baseCount + CounterCell[]</span> array (like LongAdder).
              Each thread updates its own cell, and <span style={{ color: "#22d3ee" }}>size()</span> sums them all — near zero contention even under heavy writes.
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              {["baseCount", "cell[0]", "cell[1]", "cell[2]", "cell[3]"].map((c, i) => (
                <div key={c} style={{ background: "#22d3ee11", border: "1px solid #22d3ee33", borderRadius: 6, padding: "5px 10px", fontSize: 9, color: "#22d3ee" }}>
                  {c}
                  {i > 0 && <div style={{ fontSize: 7, color: "#22d3ee55" }}>thread-local</div>}
                </div>
              ))}
              <div style={{ display: "flex", alignItems: "center", fontSize: 9, color: "#4a6080" }}>→ sum = size()</div>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn { from{opacity:0;transform:translateX(-5px)}to{opacity:1;transform:translateX(0)} }
        @keyframes popIn  { from{opacity:0;transform:scale(0.6)}to{opacity:1;transform:scale(1)} }
        @keyframes pulse  { 0%,100%{opacity:1}50%{opacity:0.5} }
      `}</style>
    </div>
  );
}
