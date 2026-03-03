import { useState, useRef, useCallback } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Feature data ────────────────────────────────────────────────────────────
const FEATURES = [
  {
    id: "virtual-threads",
    number: "01",
    jep: "JEP 444",
    title: "Virtual Threads",
    subtitle: "Project Loom · Lightweight Concurrency",
    color: "#22d3ee",
    icon: "🧵",
    tagline: "1 million threads. No sweat.",
    summary: "Virtual threads are JVM-managed lightweight threads mapped many-to-one onto OS threads. They allow millions of concurrent tasks with near-zero overhead — no thread pooling needed.",
    before: {
      label: "Before Java 21 — Platform Threads",
      color: "#ef4444",
      points: [
        "1 Java thread = 1 OS thread (~1 MB stack each)",
        "Blocking I/O blocks the OS thread",
        "Max ~thousands of threads per JVM",
        "Must use complex async/reactive code to scale",
      ],
      code: `// Each request = 1 OS thread = expensive!
ExecutorService pool = Executors.newFixedThreadPool(200);
pool.submit(() -> {
    fetchFromDB(); // BLOCKS OS thread 😢
});`,
    },
    after: {
      label: "Java 21 — Virtual Threads",
      color: "#22d3ee",
      points: [
        "Virtual thread is parked (not OS-blocked) during I/O",
        "JVM scheduler mounts/unmounts to carrier thread",
        "Run MILLIONS of virtual threads on few OS threads",
        "Same blocking API — no rewrite needed!",
      ],
      code: `// Java 21: 1 virtual thread per task — ultra cheap
try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
    for (int i = 0; i < 1_000_000; i++) {
        executor.submit(() -> fetchFromDB()); // ✅ non-blocking
    }
}
// Or directly:
Thread.ofVirtual().start(() -> doWork());`,
    },
    demo: "threads",
    keyFacts: [
      { icon: "💡", text: "NOT faster — more scalable" },
      { icon: "🔄", text: "I/O-bound tasks benefit most" },
      { icon: "⚠️", text: "Avoid synchronized on virtual threads" },
      { icon: "🏗️", text: "Part of Project Loom" },
    ],
  },
  {
    id: "pattern-matching",
    number: "02",
    jep: "JEP 441 + 440",
    title: "Pattern Matching",
    subtitle: "switch + Record Patterns · Project Amber",
    color: "#a78bfa",
    icon: "🎯",
    tagline: "Match type, destructure, guard — all in one.",
    summary: "Pattern matching for switch (JEP 441) and record patterns (JEP 440) combine to eliminate instanceof chains and manual casting. Works beautifully with sealed classes.",
    before: {
      label: "Before Java 21 — Verbose instanceof chains",
      color: "#ef4444",
      points: [
        "Manual instanceof + cast on every branch",
        "No exhaustiveness check from compiler",
        "Boilerplate getters to extract fields",
        "Easy to forget null checks",
      ],
      code: `// Ugly: cast + check + getters
static double area(Shape s) {
    if (s instanceof Circle) {
        Circle c = (Circle) s;    // manual cast 😢
        return Math.PI * c.r() * c.r();
    } else if (s instanceof Rectangle) {
        Rectangle r = (Rectangle) s;
        return r.w() * r.h();
    }
    throw new IllegalArgumentException();
}`,
    },
    after: {
      label: "Java 21 — Pattern Matching + Record Patterns",
      color: "#a78bfa",
      points: [
        "Type check + bind in one expression",
        "Record destructuring: case Circle(double r) →",
        "when guards for fine-grained conditions",
        "Compiler warns if sealed cases are missing",
      ],
      code: `sealed interface Shape permits Circle, Rectangle, Triangle {}
record Circle(double r)           implements Shape {}
record Rectangle(double w, double h) implements Shape {}
record Triangle(double base, double h) implements Shape {}

static double area(Shape s) {
    return switch (s) {
        case Circle(double r)           -> Math.PI * r * r;
        case Rectangle(double w, double h) -> w * h;
        case Triangle(double b, double h)
            when b > 0 && h > 0         -> 0.5 * b * h;  // guard!
    }; // ✅ compiler checks all cases (sealed)
}`,
    },
    demo: "pattern",
    keyFacts: [
      { icon: "🔒", text: "Works best with sealed classes" },
      { icon: "✂️", text: "Eliminates cast boilerplate" },
      { icon: "🛡️", text: "Compiler enforces exhaustiveness" },
      { icon: "📦", text: "Record deconstruction built-in" },
    ],
  },
  {
    id: "sequenced-collections",
    number: "03",
    jep: "JEP 431",
    title: "Sequenced Collections",
    subtitle: "New Collection Hierarchy · Ordered Access",
    color: "#4ade80",
    icon: "📋",
    tagline: "First, last, reversed — standardised at last.",
    summary: "Java 21 adds SequencedCollection, SequencedSet, and SequencedMap interfaces. Every ordered collection now has consistent getFirst(), getLast(), addFirst(), addLast(), and reversed() methods.",
    before: {
      label: "Before Java 21 — Inconsistent APIs",
      color: "#ef4444",
      points: [
        "No standard way to get first/last element",
        "Each collection had its own approach",
        "Reversed iteration was complex/inconsistent",
        "Easy to write buggy workarounds",
      ],
      code: `// 😱 Different ways to get FIRST element:
list.get(0);                    // ArrayList
deque.getFirst();               // LinkedList
sortedSet.first();              // TreeSet
linkedHashMap.entrySet()
  .iterator().next();           // LinkedHashMap

// 😱 Different ways to get LAST element:
list.get(list.size() - 1);     // ArrayList
deque.getLast();                // LinkedList
sortedSet.last();               // TreeSet`,
    },
    after: {
      label: "Java 21 — SequencedCollection",
      color: "#4ade80",
      points: [
        "Unified getFirst() / getLast() on all ordered collections",
        "addFirst() / addLast() / removeFirst() / removeLast()",
        "reversed() returns reversed view (no copy!)",
        "SequencedSet + SequencedMap interfaces too",
      ],
      code: `// ✅ Same API everywhere!
SequencedCollection<String> list = new ArrayList<>();
list.addFirst("A");
list.addLast("Z");

list.getFirst();  // "A"  — works on ANY ordered collection
list.getLast();   // "Z"

// Reversed view — no copy, live view
list.reversed().forEach(System.out::println); // Z, A

// SequencedMap
SequencedMap<String,Integer> map = new LinkedHashMap<>();
map.putFirst("one", 1);
map.firstEntry();  // Map.Entry<"one", 1>`,
    },
    demo: "collections",
    keyFacts: [
      { icon: "🔗", text: "ArrayList, LinkedList, TreeSet, LinkedHashMap all gain these" },
      { icon: "👁️", text: "reversed() is a live view, not a copy" },
      { icon: "📐", text: "New hierarchy: SequencedCollection → SequencedSet" },
      { icon: "🗺️", text: "SequencedMap: firstEntry() / lastEntry() / reversed()" },
    ],
  },
];

// ── Thread demo ──────────────────────────────────────────────────────────────
function ThreadDemo({ color }) {
  const [running, setRunning] = useState(false);
  const [platformThreads, setPlatformThreads] = useState([]);
  const [virtualThreads, setVirtualThreads]   = useState([]);
  const [osThreads, setOsThreads]             = useState([]);
  const [phase, setPhase] = useState("idle");
  const [log, setLog] = useState([]);
  const stopRef = useRef(false);

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-5), { msg, type, id: Date.now() + Math.random() }]);

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setPlatformThreads([]);
    setVirtualThreads([]);
    setOsThreads([]);
    setPhase("idle");
    setLog([]);
  };

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setLog([]);

    // Phase 1: Platform threads — show them blocking
    setPhase("platform");
    addLog("Creating 8 platform threads (1:1 with OS threads)...", "info");
    const pt = Array.from({ length: 8 }, (_, i) => ({ id: i, state: "running", label: `PT-${i + 1}` }));
    setPlatformThreads(pt);
    setOsThreads(pt.map((t) => ({ id: t.id, label: `OS-${t.id + 1}`, color: "#ef4444" })));
    await sleep(800);

    // Some block on I/O
    for (let i = 0; i < 8; i++) {
      if (stopRef.current) return setRunning(false);
      setPlatformThreads((ts) => ts.map((t) => t.id === i ? { ...t, state: i < 5 ? "blocked" : "running" } : t));
      if (i < 5) addLog(`PT-${i + 1}: blocking I/O — OS thread WASTED 😢`, "error");
      await sleep(200);
    }
    await sleep(600);

    if (stopRef.current) return setRunning(false);

    // Phase 2: Virtual threads
    setPhase("virtual");
    setPlatformThreads([]);
    setOsThreads([]);
    addLog("Switching to virtual threads — same I/O, far fewer OS threads!", "success");
    await sleep(500);

    // Only 3 carrier (OS) threads
    setOsThreads([
      { id: 0, label: "Carrier-1", color: "#22d3ee" },
      { id: 1, label: "Carrier-2", color: "#22d3ee" },
      { id: 2, label: "Carrier-3", color: "#22d3ee" },
    ]);
    await sleep(400);

    // 12 virtual threads mount/unmount
    const vt = Array.from({ length: 12 }, (_, i) => ({ id: i, label: `VT-${i + 1}`, state: "queued", carrier: null }));
    setVirtualThreads(vt);
    addLog("12 virtual threads created — sharing 3 carrier threads", "success");
    await sleep(500);

    for (let round = 0; round < 3; round++) {
      if (stopRef.current) return setRunning(false);
      for (let slot = 0; slot < 3; slot++) {
        const vtId = round * 3 + slot;
        if (vtId >= 12) break;
        setVirtualThreads((ts) => ts.map((t) => t.id === vtId ? { ...t, state: "mounted", carrier: slot } : t));
        addLog(`VT-${vtId + 1} mounted on Carrier-${slot + 1}`, "success");
      }
      await sleep(500);
      // Park (I/O wait) — unmount
      for (let slot = 0; slot < 3; slot++) {
        const vtId = round * 3 + slot;
        if (vtId >= 12) break;
        setVirtualThreads((ts) => ts.map((t) => t.id === vtId ? { ...t, state: "parked", carrier: null } : t));
      }
      addLog(`VTs parked during I/O — carriers free for others ✅`, "success");
      await sleep(400);
    }

    setVirtualThreads((ts) => ts.map((t) => ({ ...t, state: "done" })));
    addLog("✅ All 12 tasks done using only 3 OS threads!", "success");
    setPhase("done");
    setRunning(false);
  };

  const stateColor = { running: "#22d3ee", blocked: "#ef4444", mounted: "#4ade80", parked: "#facc15", queued: "#2a3a50", done: "#4ade80" };
  const logColors  = { info: "#64748b", error: "#ef4444", success: "#4ade80" };

  return (
    <div style={{ background: "#06080f", borderRadius: 12, padding: 14, border: `1px solid ${color}22` }}>
      {/* OS threads row */}
      {osThreads.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 8, color: "#2a3a50", letterSpacing: 2, marginBottom: 6, textTransform: "uppercase" }}>OS / Carrier Threads</div>
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {osThreads.map((t) => (
              <div key={t.id} style={{ background: t.color + "18", border: `1px solid ${t.color}44`, borderRadius: 6, padding: "4px 8px", fontSize: 9, color: t.color, fontWeight: 700 }}>{t.label}</div>
            ))}
          </div>
        </div>
      )}

      {/* Platform threads */}
      {platformThreads.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 8, color: "#2a3a50", letterSpacing: 2, marginBottom: 6, textTransform: "uppercase" }}>Platform Threads (1:1 OS)</div>
          <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
            {platformThreads.map((t) => (
              <div key={t.id} style={{
                background: stateColor[t.state] + "18", border: `1px solid ${stateColor[t.state]}44`,
                borderRadius: 6, padding: "4px 8px", fontSize: 9, color: stateColor[t.state], fontWeight: 700,
                animation: t.state === "blocked" ? "pulse 0.8s ease infinite" : "none",
              }}>
                {t.label}
                <div style={{ fontSize: 7 }}>{t.state === "blocked" ? "⛔ blocked" : "▶ active"}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Virtual threads */}
      {virtualThreads.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ fontSize: 8, color: "#2a3a50", letterSpacing: 2, marginBottom: 6, textTransform: "uppercase" }}>Virtual Threads (many:few)</div>
          <div style={{ display: "flex", gap: 3, flexWrap: "wrap" }}>
            {virtualThreads.map((t) => (
              <div key={t.id} style={{
                background: stateColor[t.state] + "18", border: `1px solid ${stateColor[t.state]}44`,
                borderRadius: 6, padding: "3px 7px", fontSize: 8, color: stateColor[t.state], fontWeight: 700,
                animation: "popIn 0.3s ease",
              }}>
                {t.label}
                <div style={{ fontSize: 6 }}>{t.state === "mounted" ? `🔗 C-${t.carrier + 1}` : t.state === "parked" ? "⏸ parked" : t.state === "done" ? "✓" : "⌛"}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Log */}
      <div style={{ minHeight: 60, marginBottom: 8 }}>
        {log.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: logColors[l.type], marginBottom: 2, animation: "fadeIn 0.2s ease" }}>› {l.msg}</div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={running ? reset : run} style={{
          flex: 1, padding: "8px", borderRadius: 8, border: "none", cursor: "pointer",
          fontFamily: "inherit", fontSize: 10, fontWeight: 800,
          background: running ? "#ef444422" : color + "22",
          color: running ? "#ef4444" : color,
          border: `1px solid ${running ? "#ef444444" : color + "44"}`,
        }}>{running ? "⏹ STOP" : "▶ RUN DEMO"}</button>
        <button onClick={reset} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #1a2535", background: "transparent", color: "#2a3a50", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
      </div>
    </div>
  );
}

// ── Pattern matching demo ────────────────────────────────────────────────────
function PatternDemo({ color }) {
  const [running, setRunning]   = useState(false);
  const [shapes, setShapes]     = useState([]);
  const [activeShape, setActiveShape] = useState(null);
  const [matchLog, setMatchLog] = useState([]);
  const stopRef = useRef(false);

  const SHAPES_DATA = [
    { type: "Circle",    r: 5,           result: "Math.PI * 5 * 5 = 78.5" },
    { type: "Rectangle", w: 4, h: 6,     result: "4 * 6 = 24.0" },
    { type: "Triangle",  b: 3, h: 4,     result: "0.5 * 3 * 4 = 6.0" },
    { type: "Circle",    r: 2,           result: "Math.PI * 2 * 2 = 12.6" },
    { type: "Rectangle", w: 10, h: 2,    result: "10 * 2 = 20.0" },
  ];
  const shapeColors = { Circle: "#22d3ee", Rectangle: "#a78bfa", Triangle: "#fb923c" };

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setMatchLog([]);
    setShapes(SHAPES_DATA.map((s, i) => ({ ...s, id: i, state: "queued" })));
    await sleep(400);

    for (let i = 0; i < SHAPES_DATA.length; i++) {
      if (stopRef.current) return setRunning(false);
      const shape = SHAPES_DATA[i];
      setActiveShape(i);
      setShapes((ss) => ss.map((s) => s.id === i ? { ...s, state: "matching" } : s));
      await sleep(500);

      const desc = shape.type === "Circle"
        ? `case Circle(double r) → r = ${shape.r}`
        : shape.type === "Rectangle"
        ? `case Rectangle(double w, double h) → w=${shape.w}, h=${shape.h}`
        : `case Triangle(double b, double h) when b>0 && h>0 → b=${shape.b}, h=${shape.h}`;

      setMatchLog((l) => [...l, { shape: shape.type, desc, result: shape.result, color: shapeColors[shape.type], id: Date.now() }]);
      setShapes((ss) => ss.map((s) => s.id === i ? { ...s, state: "matched" } : s));
      await sleep(600);
    }

    setActiveShape(null);
    setRunning(false);
  };

  const reset = () => { stopRef.current = true; setRunning(false); setShapes([]); setMatchLog([]); setActiveShape(null); };

  return (
    <div style={{ background: "#06080f", borderRadius: 12, padding: 14, border: `1px solid ${color}22` }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
        {shapes.map((s) => (
          <div key={s.id} style={{
            background: (shapeColors[s.type] || color) + (s.state === "matched" ? "22" : "0a"),
            border: `1.5px solid ${shapeColors[s.type]}${s.state === "matching" ? "" : "44"}`,
            borderRadius: 8, padding: "6px 10px", fontSize: 9,
            color: shapeColors[s.type],
            boxShadow: s.state === "matching" ? `0 0 12px ${shapeColors[s.type]}66` : "none",
            animation: s.state === "matching" ? "pulse 0.6s ease infinite" : s.state === "matched" ? "popIn 0.3s ease" : "none",
            transition: "all 0.3s",
          }}>
            <div style={{ fontWeight: 800 }}>{s.type}</div>
            <div style={{ fontSize: 7, color: shapeColors[s.type] + "88" }}>
              {s.type === "Circle" ? `r=${s.r}` : s.type === "Rectangle" ? `${s.w}×${s.h}` : `b=${s.b},h=${s.h}`}
            </div>
          </div>
        ))}
      </div>

      <div style={{ minHeight: 80, marginBottom: 8 }}>
        {matchLog.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: l.color, marginBottom: 3, animation: "fadeIn 0.2s ease" }}>
            <span style={{ fontWeight: 800 }}>case {l.desc}</span>
            <span style={{ color: "#4ade80", marginLeft: 6 }}>→ {l.result}</span>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={running ? reset : run} style={{
          flex: 1, padding: "8px", borderRadius: 8, border: "none", cursor: "pointer",
          fontFamily: "inherit", fontSize: 10, fontWeight: 800,
          background: running ? "#ef444422" : color + "22", color: running ? "#ef4444" : color,
          border: `1px solid ${running ? "#ef444444" : color + "44"}`,
        }}>{running ? "⏹ STOP" : "▶ RUN DEMO"}</button>
        <button onClick={reset} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #1a2535", background: "transparent", color: "#2a3a50", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
      </div>
    </div>
  );
}

// ── Sequenced collections demo ───────────────────────────────────────────────
function CollectionsDemo({ color }) {
  const [items, setItems] = useState([]);
  const [reversed, setReversed] = useState(false);
  const [highlight, setHighlight] = useState(null);
  const [log, setLog] = useState([]);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);

  const ITEM_COLORS = ["#f43f5e","#fb923c","#facc15","#4ade80","#22d3ee","#a78bfa"];
  const DATA = ["Alpha","Beta","Gamma","Delta","Epsilon","Zeta"];

  const addLog = (msg, c = "#64748b") => setLog((l) => [...l.slice(-5), { msg, c, id: Date.now() + Math.random() }]);

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setItems([]);
    setLog([]);
    setHighlight(null);
    setReversed(false);

    addLog("new ArrayList<>() — implements SequencedCollection", color);
    await sleep(500);

    // addLast
    for (let i = 0; i < DATA.length; i++) {
      if (stopRef.current) return setRunning(false);
      setItems((prev) => [...prev, { val: DATA[i], color: ITEM_COLORS[i], id: i }]);
      addLog(`addLast("${DATA[i]}")`, ITEM_COLORS[i]);
      await sleep(350);
    }
    await sleep(400);

    // addFirst
    if (stopRef.current) return setRunning(false);
    setItems((prev) => [{ val: "FIRST!", color: "#f43f5e", id: 99 }, ...prev]);
    addLog(`addFirst("FIRST!") → prepended to head`, "#f43f5e");
    await sleep(600);

    // getFirst / getLast
    setHighlight("first");
    addLog(`getFirst() → "FIRST!"  ← standardised Java 21!`, "#4ade80");
    await sleep(700);
    setHighlight("last");
    addLog(`getLast() → "Zeta"  ← no more list.get(size-1)!`, "#4ade80");
    await sleep(700);
    setHighlight(null);

    // reversed
    if (stopRef.current) return setRunning(false);
    setReversed(true);
    addLog(`reversed() → live reversed view (no copy!)`, color);
    await sleep(700);
    setReversed(false);

    addLog("✅ SequencedCollection — consistent API everywhere!", "#4ade80");
    setRunning(false);
  };

  const reset = () => { stopRef.current = true; setRunning(false); setItems([]); setLog([]); setHighlight(null); setReversed(false); };

  const displayItems = reversed ? [...items].reverse() : items;

  return (
    <div style={{ background: "#06080f", borderRadius: 12, padding: 14, border: `1px solid ${color}22` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
        <div style={{ fontSize: 8, color: "#2a3a50", letterSpacing: 2, textTransform: "uppercase" }}>Collection</div>
        {reversed && <div style={{ fontSize: 8, color, fontWeight: 800, padding: "2px 8px", background: color + "22", borderRadius: 4, border: `1px solid ${color}44` }}>🔄 reversed()</div>}
      </div>

      <div style={{ display: "flex", gap: 3, flexWrap: "wrap", marginBottom: 10, minHeight: 38 }}>
        {displayItems.map((item, i) => {
          const isFirst = !reversed ? i === 0 : i === displayItems.length - 1;
          const isLast  = !reversed ? i === displayItems.length - 1 : i === 0;
          const glow = (highlight === "first" && isFirst) || (highlight === "last" && isLast);
          return (
            <div key={item.id} style={{
              background: item.color + (glow ? "33" : "18"),
              border: `1.5px solid ${item.color}${glow ? "" : "44"}`,
              borderRadius: 7, padding: "4px 9px", fontSize: 9, color: item.color, fontWeight: 700,
              boxShadow: glow ? `0 0 14px ${item.color}88` : "none",
              animation: "popIn 0.3s ease",
              transition: "all 0.3s",
              position: "relative",
            }}>
              {item.val}
              {isFirst && highlight === "first" && <div style={{ position: "absolute", top: -14, left: "50%", transform: "translateX(-50%)", fontSize: 7, color: "#4ade80", whiteSpace: "nowrap" }}>getFirst()</div>}
              {isLast && highlight === "last" && <div style={{ position: "absolute", top: -14, left: "50%", transform: "translateX(-50%)", fontSize: 7, color: "#4ade80", whiteSpace: "nowrap" }}>getLast()</div>}
            </div>
          );
        })}
      </div>

      <div style={{ minHeight: 60, marginBottom: 8 }}>
        {log.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: l.c, marginBottom: 2, animation: "fadeIn 0.2s ease" }}>› {l.msg}</div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={running ? reset : run} style={{
          flex: 1, padding: "8px", borderRadius: 8, border: "none", cursor: "pointer",
          fontFamily: "inherit", fontSize: 10, fontWeight: 800,
          background: running ? "#ef444422" : color + "22", color: running ? "#ef4444" : color,
          border: `1px solid ${running ? "#ef444444" : color + "44"}`,
        }}>{running ? "⏹ STOP" : "▶ RUN DEMO"}</button>
        <button onClick={reset} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #1a2535", background: "transparent", color: "#2a3a50", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
      </div>
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function Java21Features() {
  const [activeFeature, setActiveFeature] = useState(0);
  const [codeTab, setCodeTab] = useState("after"); // before | after

  const feat = FEATURES[activeFeature];

  return (
    <div style={{
      minHeight: "100vh",
      background: "#030408",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "26px 12px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 22 }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#0c111e", border: "1px solid #1a2535", borderRadius: 20, padding: "4px 16px", marginBottom: 10 }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 6px #4ade80" }} />
          <span style={{ fontSize: 9, color: "#4ade80", fontWeight: 800, letterSpacing: 2 }}>LTS — September 2023</span>
        </div>
        <h1 style={{
          fontSize: "clamp(24px, 5vw, 46px)", fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #22d3ee, #a78bfa, #4ade80, #facc15)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>Java 21 — Top 3 Features</h1>
        <p style={{ color: "#1e3050", fontSize: 10, marginTop: 6 }}>
          15 JEPs · 3 finalized highlights · Project Loom + Project Amber
        </p>
      </div>

      {/* Feature selector */}
      <div style={{ display: "flex", gap: 8, marginBottom: 22, width: "100%", maxWidth: 820, flexWrap: "wrap" }}>
        {FEATURES.map((f, i) => (
          <button key={f.id} onClick={() => { setActiveFeature(i); setCodeTab("after"); }} style={{
            flex: 1, minWidth: 180, padding: "14px 16px", borderRadius: 12, border: "none", cursor: "pointer",
            fontFamily: "inherit", textAlign: "left",
            background: activeFeature === i ? f.color + "18" : "#0a0d1a",
            border: `1.5px solid ${activeFeature === i ? f.color : "#1a2535"}`,
            transition: "all 0.25s",
            boxShadow: activeFeature === i ? `0 0 20px ${f.color}22` : "none",
          }}>
            <div style={{ fontSize: 8, color: f.color + "88", marginBottom: 4, letterSpacing: 1 }}>{f.jep}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
              <span style={{ fontSize: 18 }}>{f.icon}</span>
              <span style={{ fontSize: 12, fontWeight: 800, color: activeFeature === i ? f.color : "#4a6080" }}>{f.title}</span>
            </div>
            <div style={{ fontSize: 8, color: "#2a3a50" }}>{f.subtitle}</div>
          </button>
        ))}
      </div>

      <div style={{ width: "100%", maxWidth: 820 }}>
        {/* Feature hero */}
        <div style={{ background: "#0a0d1a", borderRadius: 16, padding: "18px 20px", marginBottom: 14, border: `1px solid ${feat.color}33` }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
            <div style={{ fontSize: 44 }}>{feat.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 9, color: feat.color, fontWeight: 800, background: feat.color + "22", padding: "2px 8px", borderRadius: 4, border: `1px solid ${feat.color}44` }}>{feat.jep}</span>
                <span style={{ fontSize: 9, color: "#2a3a50" }}>FINALIZED</span>
              </div>
              <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 800, color: feat.color }}>{feat.title}</h2>
              <div style={{ fontSize: 12, color: feat.color + "88", marginBottom: 8, fontStyle: "italic" }}>"{feat.tagline}"</div>
              <div style={{ fontSize: 10, color: "#4a6080", lineHeight: 1.7 }}>{feat.summary}</div>
            </div>
          </div>
        </div>

        {/* Before / After code */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", gap: 4, marginBottom: 0, background: "#0a0d1a", borderRadius: "10px 10px 0 0", padding: 4, border: "1px solid #1a2535", borderBottom: "none" }}>
            {["before","after"].map((tab) => (
              <button key={tab} onClick={() => setCodeTab(tab)} style={{
                flex: 1, padding: "7px", borderRadius: 7, border: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 10, fontWeight: 700,
                background: codeTab === tab ? (tab === "after" ? feat.color + "22" : "#ef444422") : "transparent",
                color: codeTab === tab ? (tab === "after" ? feat.color : "#ef4444") : "#2a3a50",
              }}>
                {tab === "before" ? `❌ ${feat.before.label}` : `✅ ${feat.after.label}`}
              </button>
            ))}
          </div>
          <div style={{
            background: "#06080f", borderRadius: "0 0 12px 12px",
            border: `1px solid ${codeTab === "after" ? feat.color + "44" : "#ef444444"}`,
            padding: "14px 16px",
          }}>
            <div style={{ marginBottom: 10 }}>
              {(codeTab === "before" ? feat.before : feat.after).points.map((p, i) => (
                <div key={i} style={{ fontSize: 9, color: codeTab === "before" ? "#ef4444" : "#4ade80", marginBottom: 5, display: "flex", gap: 6 }}>
                  <span>{codeTab === "before" ? "⚠" : "✓"}</span>{p}
                </div>
              ))}
            </div>
            <pre style={{ margin: 0, fontSize: 10, lineHeight: 1.8, color: "#4a6080", fontFamily: "inherit", whiteSpace: "pre-wrap" }}>
              {(codeTab === "before" ? feat.before : feat.after).code.split("\n").map((line, i) => {
                const isComment = line.trim().startsWith("//");
                const hasSuccess = line.includes("✅") || line.includes("//");
                const hasError = line.includes("😢") || line.includes("😱");
                return (
                  <div key={i} style={{
                    color: isComment ? "#2a4060" : hasError ? "#ef4444" : hasSuccess ? "#4a6080" : "#8ab4cc",
                    background: line.includes("✅") || line.includes("// Java 21") ? feat.color + "08" : "transparent",
                    borderRadius: 3, padding: "0 2px",
                  }}>{line}</div>
                );
              })}
            </pre>
          </div>
        </div>

        {/* Key facts */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 6, marginBottom: 14 }}>
          {feat.keyFacts.map((f, i) => (
            <div key={i} style={{ background: "#0a0d1a", border: `1px solid ${feat.color}18`, borderRadius: 8, padding: "8px 12px", display: "flex", gap: 8, alignItems: "flex-start" }}>
              <span style={{ fontSize: 14 }}>{f.icon}</span>
              <span style={{ fontSize: 9, color: "#4a6080", lineHeight: 1.6 }}>{f.text}</span>
            </div>
          ))}
        </div>

        {/* Live demo */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 9, color: feat.color, fontWeight: 800, letterSpacing: 3, marginBottom: 8, textTransform: "uppercase" }}>▸ Live Demo</div>
          {feat.demo === "threads"     && <ThreadDemo     color={feat.color} />}
          {feat.demo === "pattern"     && <PatternDemo    color={feat.color} />}
          {feat.demo === "collections" && <CollectionsDemo color={feat.color} />}
        </div>

        {/* All 3 summary strip */}
        <div style={{ background: "#0a0d1a", borderRadius: 12, padding: 14, border: "1px solid #1a2535" }}>
          <div style={{ fontSize: 9, color: "#2a3a50", letterSpacing: 3, marginBottom: 10, textTransform: "uppercase" }}>Java 21 — All Top 3 at a Glance</div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {FEATURES.map((f) => (
              <div key={f.id} style={{ flex: 1, minWidth: 180, background: "#06080f", border: `1px solid ${f.color}22`, borderRadius: 10, padding: "10px 12px" }}>
                <div style={{ fontSize: 18, marginBottom: 4 }}>{f.icon}</div>
                <div style={{ fontSize: 10, color: f.color, fontWeight: 800, marginBottom: 2 }}>{f.title}</div>
                <div style={{ fontSize: 8, color: "#2a3a50", marginBottom: 6 }}>{f.jep}</div>
                <div style={{ fontSize: 9, color: "#4a6080", lineHeight: 1.5 }}>{f.tagline}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn { from{opacity:0;transform:translateX(-5px)}to{opacity:1;transform:translateX(0)} }
        @keyframes popIn  { from{opacity:0;transform:scale(0.7)}to{opacity:1;transform:scale(1)} }
        @keyframes pulse  { 0%,100%{opacity:1}50%{opacity:0.4} }
      `}</style>
    </div>
  );
}
