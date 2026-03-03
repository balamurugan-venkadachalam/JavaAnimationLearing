import { useState, useRef, useCallback } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BUCKET_COUNT = 8;

// Simulate Java's hashCode + bucket index
function javaHashCode(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(31, h) + key.charCodeAt(i) | 0;
  }
  return h;
}
function bucketIndex(key, n = BUCKET_COUNT) {
  const h = javaHashCode(key);
  // Java: (n-1) & hash  (spread high bits too)
  const spread = h ^ (h >>> 16);
  return ((n - 1) & spread + n) % n;
}

const PRESET_ENTRIES = [
  { key: "name",    value: "Alice" },
  { key: "age",     value: "30" },
  { key: "city",    value: "NYC" },
  { key: "country", value: "USA" },
  { key: "lang",    value: "Java" },
  { key: "name",    value: "Bob" },   // collision on key → update
  { key: "role",    value: "Dev" },
  { key: "email",   value: "a@b.c" },
];

const NODE_COLORS = [
  "#f43f5e","#fb923c","#facc15","#4ade80",
  "#22d3ee","#818cf8","#e879f9","#f472b6",
  "#34d399","#60a5fa","#fbbf24","#a78bfa",
];

const PHASES = {
  idle:       { label: "Idle",             color: "#2a3a50" },
  hash:       { label: "hashCode(key)",    color: "#facc15" },
  spread:     { label: "hash ^ (h>>>16)",  color: "#fb923c" },
  index:      { label: "(n-1) & hash",     color: "#f43f5e" },
  bucket:     { label: "Bucket lookup",    color: "#22d3ee" },
  chain:      { label: "Chain traversal",  color: "#818cf8" },
  insert:     { label: "Node inserted",    color: "#4ade80" },
  update:     { label: "Value updated",    color: "#e879f9" },
  treeify:    { label: "Treeify (≥8)",     color: "#f43f5e" },
  get:        { label: "get() found",      color: "#4ade80" },
  notfound:   { label: "get() null",       color: "#ef4444" },
  resize:     { label: "Resize triggered", color: "#f43f5e" },
};

export default function HashMapAnimation() {
  const [buckets, setBuckets]     = useState(Array.from({ length: BUCKET_COUNT }, () => []));
  const [phase, setPhase]         = useState("idle");
  const [activeKey, setActiveKey] = useState(null);
  const [activeHash, setActiveHash] = useState(null);
  const [activeBucket, setActiveBucket] = useState(null);
  const [activeSpread, setActiveSpread] = useState(null);
  const [log, setLog]             = useState([]);
  const [running, setRunning]     = useState(false);
  const [mode, setMode]           = useState("put"); // put | get | custom
  const [customKey, setCustomKey] = useState("");
  const [customVal, setCustomVal] = useState("");
  const [getKey, setGetKey]       = useState("");
  const [stats, setStats]         = useState({ size: 0, collisions: 0, maxChain: 0, loadFactor: 0 });
  const [highlightNode, setHighlightNode] = useState(null);
  const [colorMap, setColorMap]   = useState({});
  const [speed, setSpeed]         = useState(1);
  const stopRef = useRef(false);
  const colorIdx = useRef(0);

  const T = useCallback((ms) => ms / speed, [speed]);

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-9), { msg, type, id: Date.now() + Math.random() }]);

  const reset = () => {
    stopRef.current = true;
    setBuckets(Array.from({ length: BUCKET_COUNT }, () => []));
    setPhase("idle");
    setActiveKey(null);
    setActiveHash(null);
    setActiveBucket(null);
    setActiveSpread(null);
    setLog([]);
    setRunning(false);
    setStats({ size: 0, collisions: 0, maxChain: 0, loadFactor: 0 });
    setHighlightNode(null);
    setColorMap({});
    colorIdx.current = 0;
  };

  const getColor = (key) => {
    setColorMap((m) => {
      if (!m[key]) {
        const c = NODE_COLORS[colorIdx.current % NODE_COLORS.length];
        colorIdx.current++;
        return { ...m, [key]: c };
      }
      return m;
    });
    return colorMap[key] || NODE_COLORS[colorIdx.current % NODE_COLORS.length];
  };

  const doPut = async (key, value, bkts) => {
    if (stopRef.current) return bkts;
    const color = colorMap[key] || NODE_COLORS[colorIdx.current % NODE_COLORS.length];
    if (!colorMap[key]) {
      colorIdx.current++;
      setColorMap((m) => ({ ...m, [key]: color }));
    }

    setActiveKey(key);
    setHighlightNode(null);

    // Step 1: hashCode
    setPhase("hash");
    const raw = javaHashCode(key);
    setActiveHash(raw);
    addLog(`key="${key}" → hashCode() = ${raw}`, "hash");
    await sleep(T(900));
    if (stopRef.current) return bkts;

    // Step 2: spread
    setPhase("spread");
    const spread = raw ^ (raw >>> 16);
    setActiveSpread(spread);
    addLog(`hash ^ (h>>>16) = ${spread}  ← spread bits`, "spread");
    await sleep(T(800));
    if (stopRef.current) return bkts;

    // Step 3: bucket index
    setPhase("index");
    const idx = ((BUCKET_COUNT - 1) & (spread + BUCKET_COUNT)) % BUCKET_COUNT;
    setActiveBucket(idx);
    addLog(`(n-1) & hash = ${idx}  ← bucket index`, "index");
    await sleep(T(800));
    if (stopRef.current) return bkts;

    // Step 4: bucket lookup
    setPhase("bucket");
    addLog(`Looking into bucket[${idx}] — chain length: ${bkts[idx].length}`, "bucket");
    await sleep(T(700));
    if (stopRef.current) return bkts;

    // Step 5: chain traversal
    let newBkts = bkts.map((b) => [...b]);
    const chain = newBkts[idx];
    const existing = chain.findIndex((n) => n.key === key);

    if (chain.length > 0) {
      setPhase("chain");
      addLog(`Traversing chain: ${chain.map((n) => `"${n.key}"`).join(" → ")}`, "chain");
      await sleep(T(700));
      if (stopRef.current) return bkts;
    }

    if (existing !== -1) {
      // Update
      setPhase("update");
      const old = chain[existing].value;
      chain[existing] = { ...chain[existing], value, color };
      newBkts[idx] = chain;
      setBuckets(newBkts.map((b) => [...b]));
      addLog(`Key "${key}" exists → value updated "${old}" → "${value}"`, "update");
      await sleep(T(700));
    } else {
      // Collision check
      if (chain.length > 0) {
        setStats((s) => ({ ...s, collisions: s.collisions + 1 }));
        addLog(`⚡ Collision at bucket[${idx}]! Chain grows: ${chain.length + 1} nodes`, "collision");
      }
      // Insert
      setPhase("insert");
      const node = { key, value, color, id: Date.now() };
      chain.push(node);
      newBkts[idx] = chain;
      setBuckets(newBkts.map((b) => [...b]));
      setHighlightNode(node.id);

      const maxChain = Math.max(...newBkts.map((b) => b.length));
      const size = newBkts.reduce((a, b) => a + b.length, 0);
      const lf = (size / BUCKET_COUNT).toFixed(2);
      setStats({ size, collisions: 0, maxChain, loadFactor: parseFloat(lf) });
      addLog(`✅ Inserted node ("${key}", "${value}") at bucket[${idx}]`, "insert");

      if (chain.length >= 8) {
        await sleep(T(400));
        setPhase("treeify");
        addLog(`🌲 Chain length ≥ 8 → Treeify! Bucket[${idx}] converts to Red-Black Tree`, "treeify");
        await sleep(T(900));
      }

      if (parseFloat(lf) >= 0.75) {
        setPhase("resize");
        addLog(`⚠️ Load factor ${lf} ≥ 0.75 → Resize & rehash triggered!`, "resize");
        await sleep(T(600));
      }
    }

    await sleep(T(500));
    setPhase("idle");
    setActiveBucket(null);
    setActiveHash(null);
    setActiveSpread(null);
    setActiveKey(null);
    return newBkts;
  };

  const doGet = async (key, bkts) => {
    if (stopRef.current) return;
    setActiveKey(key);

    setPhase("hash");
    const raw = javaHashCode(key);
    setActiveHash(raw);
    addLog(`GET "${key}" → hashCode() = ${raw}`, "hash");
    await sleep(T(800));

    setPhase("spread");
    const spread = raw ^ (raw >>> 16);
    setActiveSpread(spread);
    addLog(`spread = ${spread}`, "spread");
    await sleep(T(600));

    setPhase("index");
    const idx = ((BUCKET_COUNT - 1) & (spread + BUCKET_COUNT)) % BUCKET_COUNT;
    setActiveBucket(idx);
    addLog(`bucket index = ${idx}`, "index");
    await sleep(T(700));

    setPhase("bucket");
    const chain = bkts[idx];
    addLog(`Checking bucket[${idx}] — ${chain.length} node(s)`, "bucket");
    await sleep(T(600));

    if (chain.length > 0) {
      setPhase("chain");
      addLog(`Traversing: ${chain.map((n) => `"${n.key}"`).join(" → ")}`, "chain");
      await sleep(T(700));
    }

    const found = chain.find((n) => n.key === key);
    if (found) {
      setPhase("get");
      setHighlightNode(found.id);
      addLog(`✅ Found! "${key}" → "${found.value}"`, "get");
    } else {
      setPhase("notfound");
      addLog(`❌ Key "${key}" not found → returns null`, "notfound");
    }
    await sleep(T(900));
    setPhase("idle");
    setActiveBucket(null);
    setActiveHash(null);
    setActiveSpread(null);
    setActiveKey(null);
    setHighlightNode(null);
  };

  const runPreset = async () => {
    stopRef.current = false;
    setRunning(true);
    setBuckets(Array.from({ length: BUCKET_COUNT }, () => []));
    setStats({ size: 0, collisions: 0, maxChain: 0, loadFactor: 0 });
    setLog([]);
    colorIdx.current = 0;
    setColorMap({});
    let bkts = Array.from({ length: BUCKET_COUNT }, () => []);
    addLog("HashMap created — capacity=8, loadFactor=0.75", "insert");
    await sleep(T(600));
    for (const { key, value } of PRESET_ENTRIES) {
      if (stopRef.current) break;
      bkts = await doPut(key, value, bkts);
    }
    setRunning(false);
  };

  const runCustomPut = async () => {
    if (!customKey.trim()) return;
    stopRef.current = false;
    setRunning(true);
    const bkts = buckets.map((b) => [...b]);
    await doPut(customKey.trim(), customVal.trim() || "null", bkts);
    setRunning(false);
  };

  const runGet = async () => {
    if (!getKey.trim()) return;
    stopRef.current = false;
    setRunning(true);
    await doGet(getKey.trim(), buckets);
    setRunning(false);
  };

  const logColors = {
    hash: "#facc15", spread: "#fb923c", index: "#f43f5e",
    bucket: "#22d3ee", chain: "#818cf8", insert: "#4ade80",
    update: "#e879f9", collision: "#ef4444", treeify: "#f43f5e",
    get: "#4ade80", notfound: "#ef4444", resize: "#f43f5e", info: "#64748b",
  };

  const phaseInfo = PHASES[phase] || PHASES.idle;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#04060e",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "24px 12px",
    }}>
      {/* ── Header ── */}
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div style={{ fontSize: 9, letterSpacing: 6, color: "#1a2535", marginBottom: 4, textTransform: "uppercase" }}>
          Java Internal · Data Structure
        </div>
        <h1 style={{
          fontSize: "clamp(22px, 4.5vw, 40px)", fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #facc15, #f43f5e, #22d3ee)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>HashMap Internals</h1>
        <p style={{ color: "#1e3050", fontSize: 10, marginTop: 4 }}>
          hashCode() → spread → bucket index → chain → insert / update
        </p>
      </div>

      {/* ── Phase indicator ── */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10, marginBottom: 16,
        background: "#0c111e", borderRadius: 10, padding: "8px 18px",
        border: `1px solid ${phaseInfo.color}44`, transition: "border-color 0.3s",
        width: "100%", maxWidth: 780,
      }}>
        <div style={{ width: 10, height: 10, borderRadius: "50%", background: phaseInfo.color, boxShadow: `0 0 8px ${phaseInfo.color}`, flexShrink: 0 }} />
        <div style={{ fontSize: 11, color: phaseInfo.color, fontWeight: 800, flex: 1 }}>{phaseInfo.label}</div>
        {activeKey && <div style={{ fontSize: 10, color: "#4a6080" }}>key = <span style={{ color: "#facc15" }}>"{activeKey}"</span></div>}
        {activeHash !== null && <div style={{ fontSize: 9, color: "#fb923c" }}>hash={activeHash}</div>}
        {activeBucket !== null && <div style={{ fontSize: 9, color: "#22d3ee" }}>bucket[{activeBucket}]</div>}
      </div>

      {/* ── Stats bar ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, width: "100%", maxWidth: 780 }}>
        {[
          { label: "Size", val: stats.size, color: "#4ade80" },
          { label: "Buckets", val: BUCKET_COUNT, color: "#22d3ee" },
          { label: "Load Factor", val: stats.loadFactor.toFixed(2), color: stats.loadFactor >= 0.75 ? "#f43f5e" : "#facc15" },
          { label: "Max Chain", val: stats.maxChain, color: stats.maxChain >= 8 ? "#f43f5e" : "#818cf8" },
          { label: "Threshold", val: "0.75", color: "#64748b" },
        ].map((s) => (
          <div key={s.label} style={{ flex: 1, background: "#0c111e", border: `1px solid ${s.color}22`, borderRadius: 8, padding: "6px 8px", textAlign: "center" }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: 8, color: "#2a3a50", marginTop: 1 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── Hash computation panel ── */}
      {(activeHash !== null || activeSpread !== null || activeBucket !== null) && (
        <div style={{
          width: "100%", maxWidth: 780, marginBottom: 14,
          background: "#080c18", borderRadius: 12, padding: "12px 16px",
          border: "1px solid #1a2535", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap",
        }}>
          <div style={{ fontSize: 10, color: "#2a3a50", flexShrink: 0 }}>HASH PIPELINE:</div>
          {[
            { label: `key="${activeKey}"`, color: "#e2e8f0", show: !!activeKey },
            { label: "→", color: "#2a3a50", show: true },
            { label: `hashCode()=${activeHash}`, color: "#facc15", show: activeHash !== null },
            { label: "→", color: "#2a3a50", show: activeSpread !== null },
            { label: `spread=${activeSpread}`, color: "#fb923c", show: activeSpread !== null },
            { label: "→", color: "#2a3a50", show: activeBucket !== null },
            { label: `(n-1)&hash=${activeBucket}`, color: "#f43f5e", show: activeBucket !== null },
            { label: "→", color: "#2a3a50", show: activeBucket !== null },
            { label: `bucket[${activeBucket}]`, color: "#22d3ee", show: activeBucket !== null },
          ].filter((x) => x.show).map((item, i) => (
            <div key={i} style={{ fontSize: 10, color: item.color, fontWeight: item.color !== "#2a3a50" ? 700 : 400,
              background: item.color !== "#2a3a50" && item.color !== "#e2e8f0" ? item.color + "15" : "transparent",
              padding: item.color !== "#2a3a50" ? "2px 7px" : "0",
              borderRadius: 5, border: item.color !== "#2a3a50" && item.color !== "#e2e8f0" ? `1px solid ${item.color}44` : "none",
              animation: "popIn 0.3s ease",
            }}>
              {item.label}
            </div>
          ))}
        </div>
      )}

      {/* ── Bucket grid ── */}
      <div style={{ width: "100%", maxWidth: 780, marginBottom: 16 }}>
        <div style={{ fontSize: 9, color: "#1a2535", letterSpacing: 3, marginBottom: 8, textTransform: "uppercase" }}>
          Hash Table — {BUCKET_COUNT} Buckets
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {buckets.map((chain, idx) => {
            const isActive = activeBucket === idx;
            return (
              <div key={idx} style={{
                display: "flex", alignItems: "flex-start", gap: 8,
                transition: "all 0.3s",
              }}>
                {/* Bucket label */}
                <div style={{
                  width: 56, flexShrink: 0, height: 34,
                  background: isActive ? "#22d3ee22" : "#080c18",
                  border: `1px solid ${isActive ? "#22d3ee" : "#1a2535"}`,
                  borderRadius: 7, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 10, color: isActive ? "#22d3ee" : "#2a3a50", fontWeight: 800,
                  transition: "all 0.3s",
                  boxShadow: isActive ? "0 0 12px #22d3ee44" : "none",
                }}>
                  [{idx}]
                </div>

                {/* Arrow */}
                <div style={{ color: chain.length > 0 ? "#22d3ee66" : "#1a2535", fontSize: 14, marginTop: 8, flexShrink: 0 }}>→</div>

                {/* Chain nodes */}
                <div style={{ display: "flex", alignItems: "center", gap: 4, flex: 1, flexWrap: "wrap" }}>
                  {chain.length === 0 ? (
                    <div style={{ fontSize: 9, color: "#1a2535", fontStyle: "italic", marginTop: 8 }}>null</div>
                  ) : (
                    chain.map((node, ni) => (
                      <div key={node.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                        <div style={{
                          background: node.color + "18",
                          border: `1.5px solid ${highlightNode === node.id ? node.color : node.color + "55"}`,
                          borderRadius: 8, padding: "4px 10px",
                          boxShadow: highlightNode === node.id ? `0 0 14px ${node.color}88` : "none",
                          animation: "popIn 0.35s ease",
                          transition: "all 0.3s",
                          minWidth: 80,
                        }}>
                          <div style={{ fontSize: 8, color: node.color + "88" }}>key</div>
                          <div style={{ fontSize: 10, color: node.color, fontWeight: 800 }}>"{node.key}"</div>
                          <div style={{ fontSize: 8, color: "#2a3a50", marginTop: 1 }}>val</div>
                          <div style={{ fontSize: 9, color: node.color + "cc" }}>"{node.value}"</div>
                        </div>
                        {ni < chain.length - 1 && (
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
                            <div style={{ fontSize: 9, color: "#818cf844" }}>next</div>
                            <div style={{ color: "#818cf8", fontSize: 12 }}>→</div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                  {/* chain length badge */}
                  {chain.length > 1 && (
                    <div style={{
                      fontSize: 8, padding: "2px 6px", borderRadius: 4, marginLeft: 4,
                      background: chain.length >= 8 ? "#f43f5e22" : "#818cf822",
                      color: chain.length >= 8 ? "#f43f5e" : "#818cf8",
                      border: `1px solid ${chain.length >= 8 ? "#f43f5e44" : "#818cf844"}`,
                    }}>
                      {chain.length >= 8 ? "🌲 tree" : `⛓ ×${chain.length}`}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Controls ── */}
      <div style={{ width: "100%", maxWidth: 780, display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>

        {/* Mode tabs */}
        <div style={{ display: "flex", gap: 4, background: "#0c111e", borderRadius: 10, padding: 4, border: "1px solid #1a2535" }}>
          {[["put","📥 put() Demo"],["get","🔍 get() Demo"],["custom","✏️ Custom put()"]].map(([v, l]) => (
            <button key={v} onClick={() => setMode(v)} style={{
              flex: 1, padding: "7px 8px", borderRadius: 7, border: "none", cursor: "pointer",
              fontFamily: "inherit", fontSize: 10, fontWeight: 700,
              background: mode === v ? "#1e3050" : "transparent",
              color: mode === v ? "#e2e8f0" : "#2a3a50",
            }}>{l}</button>
          ))}
        </div>

        {mode === "put" && (
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={running ? () => { stopRef.current = true; setRunning(false); } : runPreset}
              style={{
                flex: 1, padding: "12px", borderRadius: 10, border: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 12, fontWeight: 800, letterSpacing: 1,
                background: running ? "linear-gradient(135deg,#ef4444,#991b1b)" : "linear-gradient(135deg,#facc15,#f43f5e)",
                color: "#000", boxShadow: running ? "0 0 20px #ef444444" : "0 0 20px #facc1566",
              }}>
              {running ? "⏹ STOP" : "▶ RUN put() Demo (8 entries)"}
            </button>
            <button onClick={reset} style={{ padding: "12px 16px", borderRadius: 10, border: "1px solid #1a2535", background: "#0c111e", color: "#4a6080", cursor: "pointer", fontFamily: "inherit", fontSize: 11 }}>RESET</button>
          </div>
        )}

        {mode === "get" && (
          <div style={{ display: "flex", gap: 8 }}>
            <input value={getKey} onChange={(e) => setGetKey(e.target.value)}
              placeholder='key to find e.g. "name"'
              style={{ flex: 1, padding: "10px 14px", borderRadius: 8, border: "1px solid #1a2535", background: "#080c18", color: "#e2e8f0", fontFamily: "inherit", fontSize: 11, outline: "none" }} />
            <button onClick={running ? () => { stopRef.current = true; setRunning(false); } : runGet}
              style={{ padding: "10px 20px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 11, fontWeight: 800, background: "linear-gradient(135deg,#22d3ee,#818cf8)", color: "#000" }}>
              {running ? "⏹" : "🔍 GET"}
            </button>
          </div>
        )}

        {mode === "custom" && (
          <div style={{ display: "flex", gap: 8 }}>
            <input value={customKey} onChange={(e) => setCustomKey(e.target.value)}
              placeholder="key"
              style={{ flex: 1, padding: "10px 14px", borderRadius: 8, border: "1px solid #1a2535", background: "#080c18", color: "#e2e8f0", fontFamily: "inherit", fontSize: 11, outline: "none" }} />
            <input value={customVal} onChange={(e) => setCustomVal(e.target.value)}
              placeholder="value"
              style={{ flex: 1, padding: "10px 14px", borderRadius: 8, border: "1px solid #1a2535", background: "#080c18", color: "#e2e8f0", fontFamily: "inherit", fontSize: 11, outline: "none" }} />
            <button onClick={running ? () => { stopRef.current = true; setRunning(false); } : runCustomPut}
              style={{ padding: "10px 20px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 11, fontWeight: 800, background: "linear-gradient(135deg,#4ade80,#22d3ee)", color: "#000" }}>
              {running ? "⏹" : "📥 PUT"}
            </button>
          </div>
        )}

        {/* Speed */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#0c111e", border: "1px solid #1a2535", borderRadius: 10, padding: "8px 14px" }}>
          <span style={{ fontSize: 9, color: "#2a3a50" }}>SPEED</span>
          {[{ v: 0.4, l: "🐢 Slow" }, { v: 1, l: "🚶 Normal" }, { v: 2, l: "🚀 Fast" }].map((s) => (
            <button key={s.v} onClick={() => setSpeed(s.v)} style={{
              padding: "4px 12px", borderRadius: 6, border: "none", cursor: "pointer",
              fontFamily: "inherit", fontSize: 9, fontWeight: 700,
              background: speed === s.v ? "#facc1522" : "transparent",
              color: speed === s.v ? "#facc15" : "#2a3a50",
              border: `1px solid ${speed === s.v ? "#facc1544" : "transparent"}`,
            }}>{s.l}</button>
          ))}
        </div>
      </div>

      {/* ── Log ── */}
      <div style={{ width: "100%", maxWidth: 780, background: "#080c18", borderRadius: 14, border: "1px solid #1a2535", padding: 14, minHeight: 130, marginBottom: 16 }}>
        <div style={{ fontSize: 9, letterSpacing: 4, color: "#1a2535", marginBottom: 8, textTransform: "uppercase" }}>▸ Operation Log</div>
        {log.length === 0 && <div style={{ color: "#1a2535", fontSize: 11 }}>Press RUN to start...</div>}
        {log.map((entry) => (
          <div key={entry.id} style={{ fontSize: 10, color: logColors[entry.type] || "#64748b", marginBottom: 4, display: "flex", gap: 8, animation: "fadeIn 0.25s ease" }}>
            <span style={{ color: "#1a2535" }}>›</span>{entry.msg}
          </div>
        ))}
      </div>

      {/* ── Concept cards ── */}
      <div style={{ width: "100%", maxWidth: 780, display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 8 }}>
        {[
          { title: "hashCode()", color: "#facc15", desc: "Every key's hashCode() is computed first. Determines which bucket it lands in.", code: "key.hashCode()" },
          { title: "Bit Spread", color: "#fb923c", desc: "h ^ (h>>>16) mixes high bits into low bits to reduce collisions.", code: "h ^ (h >>> 16)" },
          { title: "Bucket Index", color: "#f43f5e", desc: "(n-1) & hash gives the bucket index. Faster than modulo (%).", code: "(n-1) & hash" },
          { title: "Chaining", color: "#818cf8", desc: "Collisions are resolved by a linked list (chain) inside the bucket.", code: "node.next = ..." },
          { title: "Treeify", color: "#4ade80", desc: "If chain length ≥ 8, it converts to a Red-Black Tree for O(log n) ops.", code: "chain.length ≥ 8" },
          { title: "Load Factor", color: "#22d3ee", desc: "When size/capacity ≥ 0.75, the table doubles in size and rehashes all keys.", code: "size/capacity ≥ 0.75" },
        ].map((c) => (
          <div key={c.title} style={{ background: "#0c111e", border: `1px solid ${c.color}22`, borderRadius: 10, padding: "10px 12px" }}>
            <div style={{ fontSize: 10, color: c.color, fontWeight: 800, marginBottom: 4 }}>{c.title}</div>
            <div style={{ fontSize: 9, color: "#2a3a50", lineHeight: 1.6, marginBottom: 6 }}>{c.desc}</div>
            <code style={{ fontSize: 9, color: c.color + "99", background: "#080c18", padding: "2px 6px", borderRadius: 4, display: "block" }}>{c.code}</code>
          </div>
        ))}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn { from{opacity:0;transform:translateX(-5px)}to{opacity:1;transform:translateX(0)} }
        @keyframes popIn  { from{opacity:0;transform:scale(0.6)}to{opacity:1;transform:scale(1)} }
      `}</style>
    </div>
  );
}
