import { useState, useRef } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Collection definitions ──────────────────────────────────────────────────
const COLLECTIONS = {
  // LIST family
  ArrayList: {
    family: "List",
    color: "#f43f5e",
    icon: "📋",
    internal: "Dynamic Array",
    ordered: true, sorted: false, duplicates: true, nulls: true, threadSafe: false,
    get: "O(1)", add: "O(1)*", remove: "O(n)", search: "O(n)",
    useWhen: "Fast random access by index",
    avoid: "Frequent insert/delete in middle",
    impl: "new ArrayList<>()",
    desc: "Index-based dynamic array. Best for read-heavy workloads.",
  },
  LinkedList: {
    family: "List",
    color: "#fb923c",
    icon: "🔗",
    internal: "Doubly Linked List",
    ordered: true, sorted: false, duplicates: true, nulls: true, threadSafe: false,
    get: "O(n)", add: "O(1)", remove: "O(1)", search: "O(n)",
    useWhen: "Frequent insert/delete at head/tail",
    avoid: "Random index access",
    impl: "new LinkedList<>()",
    desc: "Nodes linked by pointers. Implements List + Deque (Queue/Stack).",
  },
  Vector: {
    family: "List",
    color: "#f97316",
    icon: "🧱",
    internal: "Synchronized Array",
    ordered: true, sorted: false, duplicates: true, nulls: true, threadSafe: true,
    get: "O(1)", add: "O(1)*", remove: "O(n)", search: "O(n)",
    useWhen: "Legacy thread-safe list (prefer CopyOnWriteArrayList)",
    avoid: "Modern apps — use ArrayList + sync manually",
    impl: "new Vector<>()",
    desc: "Like ArrayList but every method is synchronized. Deprecated in practice.",
  },
  // SET family
  HashSet: {
    family: "Set",
    color: "#a78bfa",
    icon: "🔵",
    internal: "Hash Table",
    ordered: false, sorted: false, duplicates: false, nulls: true, threadSafe: false,
    get: "O(1)", add: "O(1)", remove: "O(1)", search: "O(1)",
    useWhen: "Unique elements, fast lookup",
    avoid: "When order matters",
    impl: "new HashSet<>()",
    desc: "Backed by HashMap. No duplicates, no guaranteed order.",
  },
  LinkedHashSet: {
    family: "Set",
    color: "#818cf8",
    icon: "🟣",
    internal: "Hash Table + LinkedList",
    ordered: true, sorted: false, duplicates: false, nulls: true, threadSafe: false,
    get: "O(1)", add: "O(1)", remove: "O(1)", search: "O(1)",
    useWhen: "Unique elements + insertion order",
    avoid: "When sorted order is needed",
    impl: "new LinkedHashSet<>()",
    desc: "HashSet that also maintains insertion order via doubly linked list.",
  },
  TreeSet: {
    family: "Set",
    color: "#6366f1",
    icon: "🌳",
    internal: "Red-Black Tree",
    ordered: true, sorted: true, duplicates: false, nulls: false, threadSafe: false,
    get: "O(log n)", add: "O(log n)", remove: "O(log n)", search: "O(log n)",
    useWhen: "Sorted unique elements, range queries",
    avoid: "When insertion speed is critical",
    impl: "new TreeSet<>()",
    desc: "NavigableSet backed by TreeMap. Always sorted (natural or Comparator).",
  },
  // MAP family
  HashMap: {
    family: "Map",
    color: "#22d3ee",
    icon: "🗺",
    internal: "Hash Table",
    ordered: false, sorted: false, duplicates: false, nulls: true, threadSafe: false,
    get: "O(1)", add: "O(1)", remove: "O(1)", search: "O(1)",
    useWhen: "Key-value store, fastest lookup",
    avoid: "When key order matters",
    impl: "new HashMap<>()",
    desc: "Most common Map. Keys hashed to buckets. One null key allowed.",
  },
  LinkedHashMap: {
    family: "Map",
    color: "#06b6d4",
    icon: "🔷",
    internal: "Hash Table + LinkedList",
    ordered: true, sorted: false, duplicates: false, nulls: true, threadSafe: false,
    get: "O(1)", add: "O(1)", remove: "O(1)", search: "O(1)",
    useWhen: "Key-value + insertion order (e.g. LRU cache)",
    avoid: "When sorted keys needed",
    impl: "new LinkedHashMap<>()",
    desc: "HashMap + doubly linked list for insertion-order iteration.",
  },
  TreeMap: {
    family: "Map",
    color: "#0891b2",
    icon: "🌲",
    internal: "Red-Black Tree",
    ordered: true, sorted: true, duplicates: false, nulls: false, threadSafe: false,
    get: "O(log n)", add: "O(log n)", remove: "O(log n)", search: "O(log n)",
    useWhen: "Sorted keys, range queries (floorKey, ceilingKey)",
    avoid: "High-frequency insertions",
    impl: "new TreeMap<>()",
    desc: "NavigableMap. Keys always sorted. No null keys.",
  },
  Hashtable: {
    family: "Map",
    color: "#0e7490",
    icon: "🔒",
    internal: "Synchronized Hash Table",
    ordered: false, sorted: false, duplicates: false, nulls: false, threadSafe: true,
    get: "O(1)", add: "O(1)", remove: "O(1)", search: "O(1)",
    useWhen: "Legacy thread-safe map (prefer ConcurrentHashMap)",
    avoid: "New code — use ConcurrentHashMap instead",
    impl: "new Hashtable<>()",
    desc: "Like HashMap but synchronized. Null keys/values NOT allowed. Legacy.",
  },
  // QUEUE family
  PriorityQueue: {
    family: "Queue",
    color: "#4ade80",
    icon: "⭐",
    internal: "Binary Heap",
    ordered: false, sorted: true, duplicates: true, nulls: false, threadSafe: false,
    get: "O(1)", add: "O(log n)", remove: "O(log n)", search: "O(n)",
    useWhen: "Always process highest-priority element first",
    avoid: "FIFO ordering",
    impl: "new PriorityQueue<>()",
    desc: "Min-heap by default. peek() is always the smallest element.",
  },
  ArrayDeque: {
    family: "Queue",
    color: "#34d399",
    icon: "↔️",
    internal: "Resizable Array",
    ordered: true, sorted: false, duplicates: true, nulls: false, threadSafe: false,
    get: "O(1)", add: "O(1)", remove: "O(1)", search: "O(n)",
    useWhen: "Stack or Queue — faster than Stack/LinkedList",
    avoid: "Null elements",
    impl: "new ArrayDeque<>()",
    desc: "Double-ended queue (Deque). Preferred over Stack and LinkedList as queue.",
  },
};

const FAMILIES = {
  List:  { color: "#f43f5e", desc: "Ordered, index-based, allows duplicates" },
  Set:   { color: "#a78bfa", desc: "No duplicates, set math operations" },
  Map:   { color: "#22d3ee", desc: "Key-value pairs, unique keys" },
  Queue: { color: "#4ade80", desc: "FIFO / priority-based processing" },
};

const OPERATIONS = ["get", "add", "remove", "search"];
const OP_COLORS = { "O(1)": "#4ade80", "O(log n)": "#facc15", "O(n)": "#f87171" };

// ── Animated Demo ────────────────────────────────────────────────────────────
function AnimatedDemo({ name, data }) {
  const [items, setItems] = useState([]);
  const [log, setLog] = useState([]);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);

  const colors = ["#f43f5e","#fb923c","#facc15","#4ade80","#22d3ee","#a78bfa","#f472b6"];

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-5), { msg, type, id: Date.now() + Math.random() }]);

  const reset = () => {
    stopRef.current = true;
    setItems([]);
    setLog([]);
    setRunning(false);
  };

  const runDemo = async () => {
    stopRef.current = false;
    setRunning(true);
    setItems([]);
    setLog([]);

    const isMap = data.family === "Map";
    const isSet = data.family === "Set";
    const isQueue = data.family === "Queue";
    const isSorted = data.sorted;
    const maintainsOrder = data.ordered;

    const raw = isMap
      ? [["name","Alice"],["age","30"],["city","NYC"],["age","35"],["zip","10001"]]
      : ["🍎","🍌","🍎","🍇","🍓","🍋"];

    // ADD phase
    addLog(`new ${name.replace("new ","").replace("()","").trim()}() created`, "success");
    await sleep(600);

    let stored = [];
    for (let i = 0; i < raw.length; i++) {
      if (stopRef.current) return;
      const entry = raw[i];
      const isDup = isMap
        ? stored.some(s => s.key === entry[0])
        : stored.some(s => s.val === entry);

      if (!data.duplicates && isDup) {
        addLog(`${isMap ? `put("${entry[0]}","${entry[1]}")` : `add("${entry}")`} → duplicate ${isSet ? "ignored" : "overwrites"}`, "warning");
        if (isMap) {
          stored = stored.map(s => s.key === entry[0] ? { ...s, val: entry[1], color: colors[i % colors.length] } : s);
          setItems([...stored]);
        }
        await sleep(700);
        continue;
      }

      const item = isMap
        ? { key: entry[0], val: entry[1], color: colors[i % colors.length], id: i }
        : { val: entry, color: colors[i % colors.length], id: i };

      let newStored = [...stored, item];

      if (isSorted && !isMap) {
        newStored = newStored.sort((a, b) => a.val.localeCompare(b.val));
        addLog(`add("${entry}") → auto-sorted! [${newStored.map(s=>s.val).join(", ")}]`, "success");
      } else if (isSorted && isMap) {
        newStored = newStored.sort((a, b) => a.key.localeCompare(b.key));
        addLog(`put("${entry[0]}","${entry[1]}") → keys auto-sorted`, "success");
      } else if (!maintainsOrder && !isSorted) {
        addLog(`${isMap ? `put("${entry[0]}","${entry[1]}")` : `add("${entry}")`} → order NOT guaranteed`, "warning");
      } else {
        addLog(`${isMap ? `put("${entry[0]}","${entry[1]}")` : `add("${entry}")`} → inserted`, "info");
      }

      stored = newStored;
      setItems([...stored]);
      await sleep(650);
    }

    // GET / SEARCH phase
    await sleep(400);
    if (isMap) {
      addLog(`get("name") → "${stored.find(s=>s.key==="name")?.val || "null"}"`, "success");
    } else if (isQueue) {
      addLog(`peek() → "${stored[0]?.val}" (head element)`, "success");
    } else {
      addLog(`contains("🍎") → ${stored.some(s=>s.val==="🍎")}`, "success");
    }
    await sleep(700);

    // REMOVE phase
    if (stored.length > 0) {
      const toRemove = stored[0];
      stored = stored.slice(1);
      setItems([...stored]);
      addLog(`${isMap ? `remove("${toRemove.key}")` : isQueue ? `poll()` : `remove("${toRemove.val}")`} → removed`, "info");
      await sleep(600);
    }

    addLog(`✅ Demo complete — ${stored.length} item(s) remain`, "success");
    setRunning(false);
  };

  const isMap = data.family === "Map";

  return (
    <div style={{ background: "#08101c", borderRadius: 12, padding: 14, border: `1px solid ${data.color}22` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ fontSize: 10, color: data.color, fontWeight: 800, letterSpacing: 1 }}>LIVE DEMO</div>
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={reset} style={{ padding: "3px 10px", borderRadius: 5, border: "none", background: "#1a2535", color: "#4a6080", fontSize: 9, cursor: "pointer", fontFamily: "inherit" }}>RESET</button>
          <button onClick={running ? reset : runDemo} style={{
            padding: "3px 12px", borderRadius: 5, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 9, fontWeight: 800,
            background: running ? "#ef444422" : data.color + "22",
            color: running ? "#ef4444" : data.color,
            border: `1px solid ${running ? "#ef444444" : data.color + "44"}`,
          }}>
            {running ? "⏹" : "▶ RUN"}
          </button>
        </div>
      </div>

      {/* Visual buffer */}
      <div style={{ minHeight: 50, display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
        {items.length === 0 && <div style={{ fontSize: 10, color: "#1a2535" }}>press RUN...</div>}
        {items.map((item, i) => (
          <div key={item.id + "-" + i} style={{
            padding: isMap ? "3px 8px" : "4px 8px",
            borderRadius: 6,
            background: item.color + "20",
            border: `1px solid ${item.color}55`,
            fontSize: isMap ? 9 : 13,
            color: item.color,
            animation: "popIn 0.3s ease",
            fontWeight: 700,
          }}>
            {isMap ? <span><span style={{ color: item.color + "99" }}>{item.key}:</span>{item.val}</span> : item.val}
          </div>
        ))}
      </div>

      {/* Log */}
      <div style={{ minHeight: 50 }}>
        {log.map((l) => (
          <div key={l.id} style={{
            fontSize: 9, marginBottom: 2, color:
              l.type === "success" ? "#4ade80" : l.type === "warning" ? "#facc15" : "#64748b",
            animation: "fadeIn 0.2s ease",
          }}>› {l.msg}</div>
        ))}
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function JavaCollections() {
  const [activeFamily, setActiveFamily] = useState("List");
  const [selected, setSelected] = useState("ArrayList");
  const [view, setView] = useState("card"); // "card" | "compare" | "complexity"

  const familyCollections = Object.entries(COLLECTIONS).filter(([, v]) => v.family === activeFamily);
  const sel = COLLECTIONS[selected];

  const Tick = ({ val }) => (
    <span style={{ color: val ? "#4ade80" : "#ef4444", fontWeight: 800 }}>
      {val ? "✓" : "✗"}
    </span>
  );

  return (
    <div style={{
      minHeight: "100vh",
      background: "#04060f",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "24px 12px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div style={{ fontSize: 9, letterSpacing: 6, color: "#1a2535", marginBottom: 4, textTransform: "uppercase" }}>
          Java Collections Framework
        </div>
        <h1 style={{
          fontSize: "clamp(20px, 4vw, 38px)", fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #f43f5e, #a78bfa, #22d3ee, #4ade80)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>
          Collection Differences
        </h1>
        <p style={{ color: "#1e3050", fontSize: 10, marginTop: 4 }}>
          List · Set · Map · Queue — internal structure, complexity & behaviour
        </p>
      </div>

      {/* View toggle */}
      <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "#0c111e", borderRadius: 10, padding: 4, border: "1px solid #1a2535" }}>
        {[["card","📦 Explorer"], ["compare","⚖️ Compare"], ["complexity","⏱ Complexity"]].map(([v, l]) => (
          <button key={v} onClick={() => setView(v)} style={{
            padding: "7px 14px", borderRadius: 7, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 10, fontWeight: 700,
            background: view === v ? "#1e3050" : "transparent",
            color: view === v ? "#e2e8f0" : "#2a3a50",
          }}>{l}</button>
        ))}
      </div>

      {/* ── EXPLORER VIEW ── */}
      {view === "card" && (
        <div style={{ width: "100%", maxWidth: 800 }}>
          {/* Family tabs */}
          <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
            {Object.entries(FAMILIES).map(([f, info]) => (
              <button key={f} onClick={() => { setActiveFamily(f); setSelected(Object.keys(COLLECTIONS).find(k => COLLECTIONS[k].family === f)); }} style={{
                padding: "7px 18px", borderRadius: 8, border: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 11, fontWeight: 800, letterSpacing: 1,
                background: activeFamily === f ? info.color + "25" : "#0c111e",
                color: activeFamily === f ? info.color : "#2a3a50",
                border: `1px solid ${activeFamily === f ? info.color + "66" : "#1a2535"}`,
                transition: "all 0.2s",
              }}>
                {f}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 10, color: "#2a3a50", marginBottom: 12 }}>
            {FAMILIES[activeFamily].desc}
          </div>

          {/* Collection selector */}
          <div style={{ display: "flex", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
            {familyCollections.map(([name, data]) => (
              <button key={name} onClick={() => setSelected(name)} style={{
                padding: "6px 14px", borderRadius: 8, border: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 10, fontWeight: 700,
                background: selected === name ? data.color + "22" : "#0c111e",
                color: selected === name ? data.color : "#4a6080",
                border: `1px solid ${selected === name ? data.color + "66" : "#1a2535"}`,
                transition: "all 0.2s",
              }}>
                {data.icon} {name}
              </button>
            ))}
          </div>

          {sel && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {/* Left: info */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {/* Header card */}
                <div style={{
                  background: "#0c111e",
                  border: `1px solid ${sel.color}44`,
                  borderRadius: 14, padding: 16,
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
                    <div style={{ fontSize: 28 }}>{sel.icon}</div>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: sel.color }}>{selected}</div>
                      <div style={{ fontSize: 9, color: "#2a3a50" }}>{sel.family} · {sel.internal}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 10, color: "#64748b", lineHeight: 1.7, marginBottom: 10 }}>{sel.desc}</div>
                  <code style={{ fontSize: 10, color: sel.color + "cc", background: "#080c18", padding: "4px 10px", borderRadius: 6, display: "block" }}>
                    {sel.impl}
                  </code>
                </div>

                {/* Properties */}
                <div style={{ background: "#0c111e", border: "1px solid #1a2535", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 9, color: "#2a3a50", letterSpacing: 3, marginBottom: 10, textTransform: "uppercase" }}>Properties</div>
                  {[
                    ["Ordered", sel.ordered],
                    ["Sorted", sel.sorted],
                    ["Duplicates", sel.duplicates],
                    ["Null values", sel.nulls],
                    ["Thread-safe", sel.threadSafe],
                  ].map(([label, val]) => (
                    <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 7, fontSize: 10 }}>
                      <span style={{ color: "#4a6080" }}>{label}</span>
                      <Tick val={val} />
                    </div>
                  ))}
                </div>

                {/* Use when */}
                <div style={{ background: "#0c111e", border: "1px solid #1a2535", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 9, color: "#4ade80", marginBottom: 6 }}>✅ USE WHEN</div>
                  <div style={{ fontSize: 10, color: "#4a6080", lineHeight: 1.6 }}>{sel.useWhen}</div>
                  <div style={{ fontSize: 9, color: "#ef4444", marginTop: 10, marginBottom: 6 }}>❌ AVOID WHEN</div>
                  <div style={{ fontSize: 10, color: "#4a6080", lineHeight: 1.6 }}>{sel.avoid}</div>
                </div>
              </div>

              {/* Right: complexity + demo */}
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {/* Complexity */}
                <div style={{ background: "#0c111e", border: "1px solid #1a2535", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 9, color: "#2a3a50", letterSpacing: 3, marginBottom: 10, textTransform: "uppercase" }}>Time Complexity</div>
                  {OPERATIONS.map((op) => (
                    <div key={op} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <span style={{ fontSize: 10, color: "#4a6080" }}>{op}()</span>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <div style={{ width: 60, height: 5, background: "#0a1020", borderRadius: 3, overflow: "hidden" }}>
                          <div style={{
                            height: "100%", borderRadius: 3,
                            background: OP_COLORS[sel[op]],
                            width: sel[op] === "O(1)" ? "30%" : sel[op] === "O(log n)" ? "60%" : "100%",
                            transition: "width 0.5s ease",
                          }} />
                        </div>
                        <span style={{ fontSize: 10, color: OP_COLORS[sel[op]], fontWeight: 800, width: 60, textAlign: "right" }}>{sel[op]}</span>
                      </div>
                    </div>
                  ))}
                  <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                    {Object.entries(OP_COLORS).map(([k, c]) => (
                      <div key={k} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 8, color: c }}>
                        <div style={{ width: 6, height: 6, borderRadius: "50%", background: c }} />{k}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Internal structure visual */}
                <div style={{ background: "#0c111e", border: "1px solid #1a2535", borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 9, color: "#2a3a50", letterSpacing: 3, marginBottom: 10, textTransform: "uppercase" }}>Internal Structure</div>
                  <InternalStructure name={selected} data={sel} />
                </div>

                {/* Live demo */}
                <AnimatedDemo name={selected} data={sel} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── COMPARE VIEW ── */}
      {view === "compare" && (
        <div style={{ width: "100%", maxWidth: 860, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "separate", borderSpacing: "0 4px", fontSize: 10 }}>
            <thead>
              <tr>
                {["Collection","Family","Internal","Ordered","Sorted","Dupes","Null","Thread-safe","get()","add()","remove()"].map(h => (
                  <th key={h} style={{ padding: "6px 8px", color: "#2a3a50", fontWeight: 700, textAlign: "left", fontSize: 9, letterSpacing: 1 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(COLLECTIONS).map(([name, d]) => (
                <tr key={name} onClick={() => { setSelected(name); setActiveFamily(d.family); setView("card"); }}
                  style={{ cursor: "pointer", transition: "all 0.2s" }}
                >
                  {[
                    <td key="name" style={{ padding: "7px 8px", background: "#0c111e", borderRadius: "8px 0 0 8px", border: `1px solid ${d.color}33`, borderRight: "none" }}>
                      <span style={{ color: d.color, fontWeight: 800 }}>{d.icon} {name}</span>
                    </td>,
                    <td key="fam" style={{ padding: "7px 8px", background: "#0c111e", border: `1px solid ${d.color}22`, borderLeft: "none", borderRight: "none" }}>
                      <span style={{ color: FAMILIES[d.family].color, fontSize: 9 }}>{d.family}</span>
                    </td>,
                    <td key="int" style={{ padding: "7px 8px", background: "#0c111e", border: `1px solid ${d.color}22`, borderLeft: "none", borderRight: "none", color: "#4a6080" }}>{d.internal}</td>,
                    ...["ordered","sorted","duplicates","nulls","threadSafe"].map(prop => (
                      <td key={prop} style={{ padding: "7px 8px", background: "#0c111e", border: `1px solid ${d.color}22`, borderLeft: "none", borderRight: "none", textAlign: "center" }}>
                        <span style={{ color: d[prop] ? "#4ade80" : "#ef4444" }}>{d[prop] ? "✓" : "✗"}</span>
                      </td>
                    )),
                    ...["get","add","remove"].map(op => (
                      <td key={op} style={{ padding: "7px 8px", background: "#0c111e", border: `1px solid ${d.color}22`, borderLeft: "none", borderRight: "none" }}>
                        <span style={{ color: OP_COLORS[d[op]], fontWeight: 700 }}>{d[op]}</span>
                      </td>
                    )),
                    <td key="end" style={{ padding: "7px 8px", background: "#0c111e", borderRadius: "0 8px 8px 0", border: `1px solid ${d.color}33`, borderLeft: "none", width: 8 }}></td>,
                  ]}
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ fontSize: 9, color: "#1a2535", marginTop: 10, textAlign: "center" }}>Click any row for details & demo</div>
        </div>
      )}

      {/* ── COMPLEXITY VIEW ── */}
      {view === "complexity" && (
        <div style={{ width: "100%", maxWidth: 800 }}>
          {Object.entries(FAMILIES).map(([family, finfo]) => (
            <div key={family} style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 11, color: finfo.color, fontWeight: 800, letterSpacing: 2, marginBottom: 8, textTransform: "uppercase" }}>
                {family} Implementations
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {Object.entries(COLLECTIONS).filter(([, d]) => d.family === family).map(([name, d]) => (
                  <div key={name} style={{ background: "#0c111e", borderRadius: 10, padding: "10px 14px", border: `1px solid ${d.color}22`, cursor: "pointer" }}
                    onClick={() => { setSelected(name); setActiveFamily(family); setView("card"); }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                      <span style={{ fontSize: 14 }}>{d.icon}</span>
                      <span style={{ fontSize: 11, color: d.color, fontWeight: 800 }}>{name}</span>
                      <span style={{ fontSize: 9, color: "#2a3a50" }}>({d.internal})</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                      {OPERATIONS.map(op => (
                        <div key={op} style={{ textAlign: "center" }}>
                          <div style={{ fontSize: 8, color: "#2a3a50", marginBottom: 3 }}>{op}()</div>
                          <div style={{
                            padding: "3px 6px", borderRadius: 5, fontSize: 9, fontWeight: 800,
                            background: OP_COLORS[d[op]] + "22",
                            color: OP_COLORS[d[op]],
                            border: `1px solid ${OP_COLORS[d[op]]}44`,
                          }}>{d[op]}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div style={{ display: "flex", gap: 16, justifyContent: "center", marginTop: 8 }}>
            {Object.entries(OP_COLORS).map(([k, c]) => (
              <div key={k} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, color: c }}>
                <div style={{ width: 10, height: 10, borderRadius: "50%", background: c }} />{k}
              </div>
            ))}
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn { from { opacity:0; transform:translateX(-4px); } to { opacity:1; transform:translateX(0); } }
        @keyframes popIn  { from { opacity:0; transform:scale(0.7); } to { opacity:1; transform:scale(1); } }
      `}</style>
    </div>
  );
}

// ── Internal Structure mini-visual ────────────────────────────────────────────
function InternalStructure({ name, data }) {
  const c = data.color;

  if (["ArrayList","Vector"].includes(name)) {
    return (
      <div>
        <div style={{ display: "flex", gap: 2, marginBottom: 6 }}>
          {["0","1","2","3","4"].map(i => (
            <div key={i} style={{ flex: 1, height: 28, background: c + "22", border: `1px solid ${c}55`, borderRadius: 4, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: c }}>
              [{i}]
            </div>
          ))}
        </div>
        <div style={{ fontSize: 9, color: "#2a3a50" }}>Contiguous memory · index-based access</div>
      </div>
    );
  }
  if (name === "LinkedList") {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 2, marginBottom: 6 }}>
          {["A","B","C"].map((v, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 2 }}>
              <div style={{ background: c + "22", border: `1px solid ${c}55`, borderRadius: 4, padding: "4px 8px", fontSize: 9, color: c }}>
                <div style={{ fontSize: 7, color: c + "66" }}>prev</div>
                {v}
                <div style={{ fontSize: 7, color: c + "66" }}>next</div>
              </div>
              {i < 2 && <span style={{ color: c + "66", fontSize: 10 }}>⇄</span>}
            </div>
          ))}
        </div>
        <div style={{ fontSize: 9, color: "#2a3a50" }}>Doubly linked nodes · O(1) head/tail ops</div>
      </div>
    );
  }
  if (["HashSet","HashMap","Hashtable"].includes(name)) {
    return (
      <div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 2, marginBottom: 6 }}>
          {["b0","b1","b2","b3","b4","b5","b6","b7"].map((b, i) => (
            <div key={b} style={{ height: 22, background: i === 2 || i === 5 ? c + "33" : "#080c18", border: `1px solid ${i === 2 || i === 5 ? c + "66" : "#1a2535"}`, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, color: i === 2 || i === 5 ? c : "#1a2535" }}>
              {i === 2 ? "●" : i === 5 ? "●" : ""}
            </div>
          ))}
        </div>
        <div style={{ fontSize: 9, color: "#2a3a50" }}>Hash buckets · key.hashCode() % capacity</div>
      </div>
    );
  }
  if (["TreeSet","TreeMap"].includes(name)) {
    return (
      <svg viewBox="0 0 100 50" style={{ width: "100%", height: 50 }}>
        {/* root */}
        <circle cx="50" cy="10" r="7" fill={c + "33"} stroke={c} strokeWidth="1" />
        <text x="50" y="13" textAnchor="middle" fill={c} fontSize="6">M</text>
        {/* left */}
        <line x1="43" y1="16" x2="28" y2="28" stroke={c + "66"} strokeWidth="0.8" />
        <circle cx="25" cy="33" r="7" fill={c + "22"} stroke={c + "88"} strokeWidth="1" />
        <text x="25" y="36" textAnchor="middle" fill={c} fontSize="6">D</text>
        {/* right */}
        <line x1="57" y1="16" x2="72" y2="28" stroke={c + "66"} strokeWidth="0.8" />
        <circle cx="75" cy="33" r="7" fill={c + "22"} stroke={c + "88"} strokeWidth="1" />
        <text x="75" y="36" textAnchor="middle" fill={c} fontSize="6">T</text>
        <text x="50" y="48" textAnchor="middle" fill="#2a3a50" fontSize="5">Red-Black Tree · always balanced</text>
      </svg>
    );
  }
  if (["LinkedHashSet","LinkedHashMap"].includes(name)) {
    return (
      <div>
        <div style={{ display: "flex", gap: 2, marginBottom: 4 }}>
          {["A","B","C","D"].map((v, i) => (
            <div key={i} style={{ background: c + "22", border: `1px solid ${c}55`, borderRadius: 4, padding: "3px 8px", fontSize: 9, color: c, position: "relative" }}>
              {v}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 2, marginBottom: 6 }}>
          {["→","→","→"].map((a, i) => <span key={i} style={{ color: c + "66", fontSize: 10 }}>{a}</span>)}
        </div>
        <div style={{ fontSize: 9, color: "#2a3a50" }}>Hash table + linked list for insertion order</div>
      </div>
    );
  }
  if (name === "PriorityQueue") {
    return (
      <svg viewBox="0 0 100 55" style={{ width: "100%", height: 55 }}>
        <circle cx="50" cy="10" r="8" fill={c + "33"} stroke={c} strokeWidth="1" />
        <text x="50" y="13" textAnchor="middle" fill={c} fontSize="7">1</text>
        <line x1="43" y1="17" x2="30" y2="27" stroke={c + "66"} strokeWidth="0.8" />
        <circle cx="27" cy="32" r="7" fill={c + "22"} stroke={c + "88"} strokeWidth="1" />
        <text x="27" y="35" textAnchor="middle" fill={c} fontSize="7">3</text>
        <line x1="57" y1="17" x2="70" y2="27" stroke={c + "66"} strokeWidth="0.8" />
        <circle cx="73" cy="32" r="7" fill={c + "22"} stroke={c + "88"} strokeWidth="1" />
        <text x="73" y="35" textAnchor="middle" fill={c} fontSize="7">5</text>
        <text x="50" y="52" textAnchor="middle" fill="#2a3a50" fontSize="5">Min-Heap · peek() always = minimum</text>
      </svg>
    );
  }
  if (name === "ArrayDeque") {
    return (
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 6 }}>
          <span style={{ fontSize: 9, color: c }}>HEAD →</span>
          {["A","B","C","D"].map((v, i) => (
            <div key={i} style={{ background: c + "22", border: `1px solid ${c}55`, borderRadius: 4, padding: "4px 8px", fontSize: 10, color: c }}>{v}</div>
          ))}
          <span style={{ fontSize: 9, color: c }}>← TAIL</span>
        </div>
        <div style={{ fontSize: 9, color: "#2a3a50" }}>Both ends: addFirst/addLast/removeFirst/removeLast</div>
      </div>
    );
  }
  return <div style={{ fontSize: 9, color: "#2a3a50" }}>{data.internal}</div>;
}
