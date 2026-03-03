import { useState, useRef, useCallback } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ITEM_COLORS = [
  "#f43f5e","#fb923c","#facc15","#4ade80",
  "#22d3ee","#818cf8","#e879f9","#f472b6",
  "#34d399","#60a5fa","#fbbf24","#a78bfa",
];

const INITIAL_DATA = [
  { id: 0, name: "Alice",   age: 30, salary: 75000, dept: "Eng" },
  { id: 1, name: "Bob",     age: 17, salary: 42000, dept: "HR"  },
  { id: 2, name: "Charlie", age: 25, salary: 91000, dept: "Eng" },
  { id: 3, name: "Diana",   age: 22, salary: 38000, dept: "Mkt" },
  { id: 4, name: "Eve",     age: 35, salary: 112000,dept: "Eng" },
  { id: 5, name: "Frank",   age: 16, salary: 29000, dept: "HR"  },
  { id: 6, name: "Grace",   age: 28, salary: 67000, dept: "Mkt" },
];

const PIPELINES = [
  {
    id: "filter_map",
    label: "filter + map + collect",
    color: "#22d3ee",
    icon: "🔍",
    code: `list.stream()\n  .filter(p -> p.age >= 18)\n  .map(p -> p.name.toUpperCase())\n  .collect(Collectors.toList())`,
    steps: [
      { op: "source",  label: "source()",  desc: "Stream created from List — 7 elements enter the pipeline" },
      { op: "filter",  label: "filter()",  desc: "Keep only age >= 18 — removes Bob(17) and Frank(16)" },
      { op: "map",     label: "map()",     desc: "Transform each Person → name.toUpperCase()" },
      { op: "collect", label: "collect()", desc: "Terminal op — materialise stream into a List" },
    ],
  },
  {
    id: "sorted_limit",
    label: "sorted + limit + forEach",
    color: "#a78bfa",
    icon: "🔢",
    code: `list.stream()\n  .sorted(Comparator.comparing(p -> p.salary))\n  .limit(3)\n  .forEach(p -> System.out.println(p.name))`,
    steps: [
      { op: "source",  label: "source()",  desc: "Stream created — all 7 elements" },
      { op: "sorted",  label: "sorted()",  desc: "Sort ascending by salary — full stream evaluated here (stateful)" },
      { op: "limit",   label: "limit(3)",  desc: "Short-circuit: keep only first 3 elements" },
      { op: "forEach", label: "forEach()", desc: "Terminal op — print each name (no return value)" },
    ],
  },
  {
    id: "reduce",
    label: "reduce()",
    color: "#fb923c",
    icon: "➕",
    code: `list.stream()\n  .map(p -> p.salary)\n  .reduce(0, Integer::sum)`,
    steps: [
      { op: "source", label: "source()",  desc: "Stream created — all 7 elements" },
      { op: "map",    label: "map()",     desc: "Extract salary from each Person → Integer stream" },
      { op: "reduce", label: "reduce()",  desc: "Fold: accumulate sum left-to-right: 0 + s1 + s2 + ... Terminal op" },
    ],
  },
  {
    id: "groupby",
    label: "collect(groupingBy)",
    color: "#4ade80",
    icon: "📦",
    code: `list.stream()\n  .collect(Collectors.groupingBy(\n    p -> p.dept\n  ))`,
    steps: [
      { op: "source",  label: "source()",     desc: "Stream created — all 7 elements" },
      { op: "groupBy", label: "groupingBy()", desc: "Terminal: bucket each Person by dept field → Map<String,List<Person>>" },
    ],
  },
  {
    id: "flatmap",
    label: "flatMap()",
    color: "#f43f5e",
    icon: "🔀",
    code: `list.stream()\n  .map(p -> p.name.split(""))\n  .flatMap(Arrays::stream)\n  .distinct()\n  .collect(Collectors.toList())`,
    steps: [
      { op: "source",   label: "source()",   desc: "Stream created — 7 Persons" },
      { op: "map",      label: "map()",      desc: "Split each name into char array → Stream<String[]>" },
      { op: "flatMap",  label: "flatMap()",  desc: "Flatten nested streams: Stream<String[]> → Stream<String> (individual chars)" },
      { op: "distinct", label: "distinct()", desc: "Remove duplicate characters (stateful intermediate op)" },
      { op: "collect",  label: "collect()",  desc: "Collect unique chars into List" },
    ],
  },
  {
    id: "anyMatch",
    label: "anyMatch / count / min / max",
    color: "#facc15",
    icon: "🎯",
    code: `// anyMatch\nlist.stream().anyMatch(p -> p.age > 30);\n// count\nlist.stream().filter(p->p.dept.equals("Eng")).count();\n// max\nlist.stream().max(Comparator.comparing(p->p.salary));`,
    steps: [
      { op: "source",   label: "source()",   desc: "Stream created — 7 elements" },
      { op: "anyMatch", label: "anyMatch()",  desc: "Short-circuit: returns true on first match. Eve(35)>30 → stops early!" },
      { op: "filter",   label: "filter()",   desc: "Keep dept == Eng: Alice, Charlie, Eve" },
      { op: "count",    label: "count()",    desc: "Terminal: count remaining elements → 3" },
      { op: "max",      label: "max()",      desc: "Terminal: find Person with highest salary → Eve(112000)" },
    ],
  },
];

const OP_META = {
  source:   { color: "#64748b", badge: "SRC",      type: "source"       },
  filter:   { color: "#22d3ee", badge: "FILTER",   type: "intermediate" },
  map:      { color: "#a78bfa", badge: "MAP",       type: "intermediate" },
  flatMap:  { color: "#f43f5e", badge: "FLATMAP",  type: "intermediate" },
  sorted:   { color: "#fb923c", badge: "SORTED",   type: "stateful"     },
  limit:    { color: "#facc15", badge: "LIMIT",    type: "short-circuit"},
  distinct: { color: "#4ade80", badge: "DISTINCT", type: "stateful"     },
  collect:  { color: "#4ade80", badge: "COLLECT",  type: "terminal"     },
  forEach:  { color: "#4ade80", badge: "FOREACH",  type: "terminal"     },
  reduce:   { color: "#fb923c", badge: "REDUCE",   type: "terminal"     },
  groupBy:  { color: "#4ade80", badge: "GROUPBY",  type: "terminal"     },
  anyMatch: { color: "#f43f5e", badge: "ANYMATCH", type: "short-circuit"},
  count:    { color: "#4ade80", badge: "COUNT",    type: "terminal"     },
  max:      { color: "#4ade80", badge: "MAX",       type: "terminal"     },
  min:      { color: "#4ade80", badge: "MIN",       type: "terminal"     },
};

const TYPE_COLORS = {
  source: "#64748b", intermediate: "#22d3ee",
  stateful: "#fb923c", "short-circuit": "#f43f5e", terminal: "#4ade80",
};

function ItemChip({ item, color, small, dimmed }) {
  return (
    <div style={{
      display: "inline-flex", flexDirection: "column", alignItems: "center",
      background: (dimmed ? "#1a2535" : color) + "18",
      border: `1px solid ${dimmed ? "#1a2535" : color + "55"}`,
      borderRadius: 6,
      padding: small ? "2px 5px" : "4px 8px",
      opacity: dimmed ? 0.3 : 1,
      transition: "all 0.35s",
      animation: !dimmed ? "popIn 0.3s ease" : "none",
      minWidth: small ? 28 : 48,
    }}>
      <div style={{ fontSize: small ? 8 : 9, fontWeight: 800, color: dimmed ? "#2a3a50" : color }}>
        {item.name || item.val || item}
      </div>
      {!small && item.age !== undefined && (
        <div style={{ fontSize: 7, color: (dimmed ? "#1a2535" : color) + "88" }}>
          {item.age}y · {(item.salary / 1000).toFixed(0)}k
        </div>
      )}
    </div>
  );
}

export default function StreamAnimation() {
  const [selected, setSelected]   = useState(PIPELINES[0]);
  const [running, setRunning]     = useState(false);
  const [speed, setSpeed]         = useState(1);
  const [activeStep, setActiveStep] = useState(-1);
  const [lanes, setLanes]         = useState([]); // array of {step, items, highlighted}
  const [result, setResult]       = useState(null);
  const [log, setLog]             = useState([]);
  const [reduceAcc, setReduceAcc] = useState(null);
  const stopRef = useRef(false);

  const T = useCallback((ms) => ms / speed, [speed]);

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-8), { msg, type, id: Date.now() + Math.random() }]);

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setActiveStep(-1);
    setLanes([]);
    setResult(null);
    setLog([]);
    setReduceAcc(null);
  };

  const pushLane = (step, items, extra = {}) => {
    setLanes((prev) => {
      const exists = prev.find((l) => l.step === step);
      if (exists) return prev.map((l) => l.step === step ? { ...l, items, ...extra } : l);
      return [...prev, { step, items, ...extra }];
    });
  };

  // ── Run pipeline ────────────────────────────────────────────────────────
  const runPipeline = async () => {
    stopRef.current = false;
    setRunning(true);
    setActiveStep(-1);
    setLanes([]);
    setResult(null);
    setLog([]);
    setReduceAcc(null);

    const pipe = selected;
    addLog(`Starting: ${pipe.label}`, "info");
    await sleep(T(400));

    if (pipe.id === "filter_map") {
      // SOURCE
      setActiveStep(0);
      pushLane("source", INITIAL_DATA.map((d, i) => ({ ...d, color: ITEM_COLORS[i] })));
      addLog("source(): 7 Person objects enter the stream", "source");
      await sleep(T(900));
      if (stopRef.current) return setRunning(false);

      // FILTER
      setActiveStep(1);
      addLog("filter(p -> p.age >= 18): evaluating each element...", "filter");
      const sourceItems = INITIAL_DATA.map((d, i) => ({ ...d, color: ITEM_COLORS[i] }));
      let passed = [];
      for (let item of sourceItems) {
        if (stopRef.current) return setRunning(false);
        const ok = item.age >= 18;
        pushLane("filter", sourceItems.map((s) => ({ ...s, dimmed: s.id > item.id || (!ok && s.id === item.id) })));
        addLog(`  ${item.name}(${item.age}) → ${ok ? "✅ pass" : "❌ filtered out"}`, ok ? "pass" : "drop");
        await sleep(T(400));
        if (ok) passed.push(item);
      }
      pushLane("filter", passed);
      addLog(`filter(): ${passed.length} pass, ${7 - passed.length} removed`, "filter");
      await sleep(T(700));
      if (stopRef.current) return setRunning(false);

      // MAP
      setActiveStep(2);
      addLog("map(p -> p.name.toUpperCase()): transforming each element...", "map");
      let mapped = [];
      for (let item of passed) {
        if (stopRef.current) return setRunning(false);
        const t = { ...item, name: item.name.toUpperCase(), transformed: true };
        mapped.push(t);
        pushLane("map", [...mapped]);
        addLog(`  ${item.name} → "${t.name}"`, "map");
        await sleep(T(350));
      }
      await sleep(T(500));
      if (stopRef.current) return setRunning(false);

      // COLLECT
      setActiveStep(3);
      addLog("collect(Collectors.toList()): materialising stream...", "terminal");
      pushLane("collect", mapped);
      await sleep(T(600));
      setResult({ type: "list", label: "List<String>", items: mapped.map((m) => m.name) });
      addLog(`✅ Result: [${mapped.map((m) => `"${m.name}"`).join(", ")}]`, "success");
    }

    else if (pipe.id === "sorted_limit") {
      setActiveStep(0);
      const src = INITIAL_DATA.map((d, i) => ({ ...d, color: ITEM_COLORS[i] }));
      pushLane("source", src);
      addLog("source(): 7 elements enter", "source");
      await sleep(T(700));

      setActiveStep(1);
      addLog("sorted(by salary): full stream evaluated — stateful operation!", "sorted");
      const sortedItems = [...src].sort((a, b) => a.salary - b.salary);
      for (let i = 0; i <= sortedItems.length; i++) {
        if (stopRef.current) return setRunning(false);
        pushLane("sorted", sortedItems.slice(0, i).concat(src.slice(i).map((s) => ({ ...s, dimmed: true }))));
        await sleep(T(250));
      }
      pushLane("sorted", sortedItems);
      addLog(`sorted: ${sortedItems.map((s) => `${s.name}(${(s.salary / 1000).toFixed(0)}k)`).join(" < ")}`, "sorted");
      await sleep(T(700));

      setActiveStep(2);
      addLog("limit(3): short-circuit — take only first 3, discard rest", "limit");
      const limited = sortedItems.slice(0, 3);
      pushLane("limit", limited);
      addLog(`limit: kept ${limited.map((l) => l.name).join(", ")}`, "limit");
      await sleep(T(700));

      setActiveStep(3);
      addLog("forEach(): printing each name...", "terminal");
      for (let item of limited) {
        if (stopRef.current) return setRunning(false);
        addLog(`  println → "${item.name}"`, "forEach");
        await sleep(T(350));
      }
      pushLane("forEach", limited);
      setResult({ type: "void", label: "void (side effect)", items: limited.map((l) => l.name) });
      addLog("✅ forEach complete — no return value (terminal, void)", "success");
    }

    else if (pipe.id === "reduce") {
      setActiveStep(0);
      const src = INITIAL_DATA.map((d, i) => ({ ...d, color: ITEM_COLORS[i] }));
      pushLane("source", src);
      addLog("source(): 7 elements", "source");
      await sleep(T(700));

      setActiveStep(1);
      addLog("map(p -> p.salary): extract salaries...", "map");
      const salaries = src.map((s) => ({ ...s, name: `${(s.salary / 1000).toFixed(0)}k`, val: s.salary }));
      pushLane("map", salaries);
      addLog(`salaries: [${salaries.map((s) => s.val).join(", ")}]`, "map");
      await sleep(T(700));

      setActiveStep(2);
      addLog("reduce(0, Integer::sum): folding from left...", "reduce");
      let acc = 0;
      for (let item of salaries) {
        if (stopRef.current) return setRunning(false);
        acc += item.val;
        setReduceAcc({ current: item.name, acc });
        addLog(`  acc = ${acc - item.val} + ${item.val} = ${acc}`, "reduce");
        pushLane("reduce", salaries.map((s) => ({ ...s, dimmed: s.id > item.id })));
        await sleep(T(450));
      }
      pushLane("reduce", salaries);
      setResult({ type: "single", label: "Integer (sum)", value: acc });
      addLog(`✅ Result: ${acc.toLocaleString()}`, "success");
    }

    else if (pipe.id === "groupby") {
      setActiveStep(0);
      const src = INITIAL_DATA.map((d, i) => ({ ...d, color: ITEM_COLORS[i] }));
      pushLane("source", src);
      addLog("source(): 7 elements", "source");
      await sleep(T(700));

      setActiveStep(1);
      addLog("groupingBy(p -> p.dept): bucketing into Map...", "groupBy");
      const groups = {};
      for (let item of src) {
        if (stopRef.current) return setRunning(false);
        if (!groups[item.dept]) groups[item.dept] = [];
        groups[item.dept].push(item);
        pushLane("groupBy", Object.entries(groups).map(([k, v]) => ({ key: k, items: v })));
        addLog(`  ${item.name} → groups["${item.dept}"]`, "groupBy");
        await sleep(T(400));
      }
      setResult({ type: "map", label: "Map<String, List<Person>>", groups });
      addLog(`✅ Result: {Eng:3, HR:2, Mkt:2}`, "success");
    }

    else if (pipe.id === "flatmap") {
      setActiveStep(0);
      const src = INITIAL_DATA.slice(0, 4).map((d, i) => ({ ...d, color: ITEM_COLORS[i] }));
      pushLane("source", src);
      addLog("source(): first 4 Persons", "source");
      await sleep(T(700));

      setActiveStep(1);
      addLog("map(p -> p.name.split(\"\")): each name → char array...", "map");
      const arrays = src.map((s) => ({ ...s, chars: s.name.split(""), name: `[${s.name.split("").join(",")}]` }));
      pushLane("map", arrays);
      addLog("Each Person → String[] of characters", "map");
      await sleep(T(800));

      setActiveStep(2);
      addLog("flatMap(Arrays::stream): flatten nested arrays into single stream...", "flatMap");
      let flatChars = [];
      for (let arr of arrays) {
        if (stopRef.current) return setRunning(false);
        for (let c of arr.chars) {
          flatChars.push({ name: c, color: arr.color, id: Math.random() });
          pushLane("flatMap", [...flatChars]);
          await sleep(T(100));
        }
      }
      addLog(`flatMap: ${flatChars.length} chars in stream`, "flatMap");
      await sleep(T(500));

      setActiveStep(3);
      addLog("distinct(): remove duplicates...", "distinct");
      const seen = new Set();
      const distinctChars = [];
      for (let c of flatChars) {
        if (!seen.has(c.name)) { seen.add(c.name); distinctChars.push(c); }
      }
      pushLane("distinct", distinctChars);
      addLog(`distinct: ${distinctChars.length} unique chars remain`, "distinct");
      await sleep(T(700));

      setActiveStep(4);
      addLog("collect(toList()): materialise...", "terminal");
      pushLane("collect", distinctChars);
      setResult({ type: "list", label: "List<String> (unique chars)", items: distinctChars.map((c) => c.name) });
      addLog(`✅ ${distinctChars.length} unique chars collected`, "success");
    }

    else if (pipe.id === "anyMatch") {
      setActiveStep(0);
      const src = INITIAL_DATA.map((d, i) => ({ ...d, color: ITEM_COLORS[i] }));
      pushLane("source", src);
      addLog("source(): 7 elements for 3 terminal demos", "source");
      await sleep(T(700));

      // anyMatch
      setActiveStep(1);
      addLog("anyMatch(p -> p.age > 30): checking...", "anyMatch");
      for (let item of src) {
        if (stopRef.current) return setRunning(false);
        addLog(`  ${item.name}(${item.age}) > 30? ${item.age > 30 ? "✅ YES — short-circuit!" : "❌ no"}`, item.age > 30 ? "pass" : "drop");
        await sleep(T(350));
        if (item.age > 30) {
          pushLane("anyMatch", [item]);
          addLog(`anyMatch → true (stopped at ${item.name})`, "success");
          break;
        }
      }
      await sleep(T(600));

      // count
      setActiveStep(2);
      addLog("filter(dept==Eng).count(): counting Eng employees...", "filter");
      const eng = src.filter((s) => s.dept === "Eng");
      pushLane("filter", eng);
      await sleep(T(500));
      addLog("count(): counting Eng → stream consumed, returns long", "terminal");
      pushLane("count", eng);
      addLog(`count → ${eng.length}`, "success");
      await sleep(T(600));

      // max
      setActiveStep(3);
      addLog("max(comparing salary): scanning for maximum...", "max");
      let maxItem = src[0];
      for (let item of src) {
        if (stopRef.current) return setRunning(false);
        if (item.salary > maxItem.salary) maxItem = item;
        pushLane("max", [maxItem]);
        await sleep(T(200));
      }
      addLog(`max → ${maxItem.name} (salary=${maxItem.salary.toLocaleString()})`, "success");
      setResult({ type: "optional", label: "Optional<Person>", value: `${maxItem.name} — $${maxItem.salary.toLocaleString()}` });
      await sleep(T(500));
      addLog("✅ All terminal operations complete", "success");
    }

    setActiveStep(pipe.steps.length - 1);
    setRunning(false);
  };

  const logColors = {
    info: "#64748b", source: "#64748b", filter: "#22d3ee", map: "#a78bfa",
    flatMap: "#f43f5e", sorted: "#fb923c", limit: "#facc15", distinct: "#4ade80",
    terminal: "#4ade80", forEach: "#4ade80", reduce: "#fb923c", groupBy: "#4ade80",
    anyMatch: "#f43f5e", pass: "#4ade80", drop: "#ef4444", success: "#4ade80",
  };

  const pipe = selected;

  return (
    <div style={{
      minHeight: "100vh",
      background: "#030509",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "24px 12px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div style={{ fontSize: 9, letterSpacing: 6, color: "#1a2535", marginBottom: 4, textTransform: "uppercase" }}>Java 8+</div>
        <h1 style={{
          fontSize: "clamp(22px, 5vw, 42px)", fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #22d3ee, #a78bfa, #4ade80)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>Stream API</h1>
        <p style={{ color: "#1a3050", fontSize: 10, marginTop: 4 }}>
          Lazy evaluation · Intermediate ops · Terminal ops · Pipeline visualization
        </p>
      </div>

      {/* Op type legend */}
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap", justifyContent: "center" }}>
        {Object.entries(TYPE_COLORS).map(([type, color]) => (
          <div key={type} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 9, color }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: color }} />
            {type}
          </div>
        ))}
      </div>

      {/* Pipeline selector */}
      <div style={{ display: "flex", gap: 6, marginBottom: 18, flexWrap: "wrap", justifyContent: "center", width: "100%", maxWidth: 820 }}>
        {PIPELINES.map((p) => (
          <button key={p.id} onClick={() => { reset(); setSelected(p); }} style={{
            padding: "7px 14px", borderRadius: 9, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 10, fontWeight: 700,
            background: selected.id === p.id ? p.color + "22" : "#080c18",
            color: selected.id === p.id ? p.color : "#2a3a50",
            border: `1px solid ${selected.id === p.id ? p.color + "66" : "#1a2535"}`,
            transition: "all 0.2s",
          }}>{p.icon} {p.label}</button>
        ))}
      </div>

      <div style={{ width: "100%", maxWidth: 820 }}>

        {/* Code panel */}
        <div style={{ background: "#06080f", borderRadius: 12, padding: "12px 16px", marginBottom: 14, border: `1px solid ${pipe.color}22` }}>
          <div style={{ fontSize: 8, color: pipe.color, letterSpacing: 3, marginBottom: 8, textTransform: "uppercase", fontWeight: 800 }}>Java Code</div>
          <pre style={{ margin: 0, fontSize: 11, color: "#4a6080", lineHeight: 2, fontFamily: "inherit" }}>
            {pipe.code.split("\n").map((line, i) => {
              const opName = Object.keys(OP_META).find((k) => line.includes(k + "(") || line.includes(k + " "));
              const meta = opName ? OP_META[opName] : null;
              return (
                <div key={i} style={{
                  color: meta ? meta.color : "#4a6080",
                  background: activeStep > 0 && meta && pipe.steps[activeStep]?.op === opName ? meta.color + "15" : "transparent",
                  borderRadius: 4, padding: "0 4px",
                  transition: "background 0.3s",
                }}>
                  {line}
                </div>
              );
            })}
          </pre>
        </div>

        {/* Pipeline steps */}
        <div style={{ display: "flex", gap: 0, marginBottom: 14, overflowX: "auto" }}>
          {pipe.steps.map((step, i) => {
            const meta = OP_META[step.op] || {};
            const isActive = activeStep === i;
            const isDone   = activeStep > i;
            return (
              <div key={i} style={{ display: "flex", alignItems: "center" }}>
                <div style={{
                  background: isActive ? meta.color + "22" : isDone ? meta.color + "11" : "#06080f",
                  border: `1.5px solid ${isActive ? meta.color : isDone ? meta.color + "55" : "#1a2535"}`,
                  borderRadius: 10, padding: "8px 12px", minWidth: 90,
                  transition: "all 0.3s",
                  boxShadow: isActive ? `0 0 16px ${meta.color}44` : "none",
                }}>
                  <div style={{ fontSize: 8, color: TYPE_COLORS[meta.type] || "#64748b", marginBottom: 2 }}>{meta.type}</div>
                  <div style={{ fontSize: 10, fontWeight: 800, color: isActive ? meta.color : isDone ? meta.color + "aa" : "#2a3a50" }}>{step.label}</div>
                  {isActive && <div style={{ width: "100%", height: 2, background: meta.color, borderRadius: 1, marginTop: 4, animation: "pulse 1s ease infinite" }} />}
                </div>
                {i < pipe.steps.length - 1 && (
                  <div style={{ color: "#1a2535", fontSize: 14, margin: "0 2px" }}>→</div>
                )}
              </div>
            );
          })}
        </div>

        {/* Active step description */}
        {activeStep >= 0 && pipe.steps[activeStep] && (
          <div style={{
            background: "#06080f", borderRadius: 10, padding: "10px 14px", marginBottom: 14,
            border: `1px solid ${(OP_META[pipe.steps[activeStep].op] || {}).color + "44" || "#1a2535"}`,
            animation: "fadeIn 0.3s ease",
          }}>
            <span style={{ fontSize: 9, fontWeight: 800, color: (OP_META[pipe.steps[activeStep].op] || {}).color }}>
              {pipe.steps[activeStep].label}&nbsp;
            </span>
            <span style={{ fontSize: 10, color: "#4a6080" }}>{pipe.steps[activeStep].desc}</span>
          </div>
        )}

        {/* Stream lanes */}
        <div style={{ background: "#06080f", borderRadius: 14, padding: 16, border: "1px solid #1a2535", marginBottom: 14, minHeight: 180 }}>
          <div style={{ fontSize: 9, color: "#1a2535", letterSpacing: 3, marginBottom: 12, textTransform: "uppercase" }}>Stream Pipeline — Live Data Flow</div>

          {lanes.length === 0 && (
            <div style={{ color: "#1a2535", fontSize: 11, textAlign: "center", paddingTop: 40 }}>Press RUN to watch data flow through the pipeline...</div>
          )}

          {lanes.map((lane) => {
            const meta = OP_META[lane.step] || {};
            const isGroupBy = lane.step === "groupBy";
            const isReduce  = lane.step === "reduce";
            return (
              <div key={lane.step} style={{ marginBottom: 12, animation: "fadeIn 0.3s ease" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <div style={{
                    fontSize: 8, fontWeight: 800, color: meta.color,
                    background: meta.color + "18", border: `1px solid ${meta.color}44`,
                    borderRadius: 4, padding: "2px 7px",
                  }}>{meta.badge || lane.step.toUpperCase()}</div>
                  {isReduce && reduceAcc && lane.step === "reduce" && (
                    <div style={{ fontSize: 9, color: "#fb923c" }}>
                      accumulator = <span style={{ fontWeight: 800, color: "#facc15" }}>{reduceAcc.acc.toLocaleString()}</span>
                    </div>
                  )}
                  <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${meta.color}44, transparent)` }} />
                  <div style={{ fontSize: 8, color: "#1a2535" }}>{isGroupBy ? "" : `${lane.items?.length ?? 0} items`}</div>
                </div>

                {isGroupBy ? (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {lane.items.map((group) => (
                      <div key={group.key} style={{ background: "#080c18", border: "1px solid #1a2535", borderRadius: 8, padding: "6px 10px", animation: "popIn 0.3s ease" }}>
                        <div style={{ fontSize: 9, color: "#4ade80", fontWeight: 800, marginBottom: 4 }}>"{group.key}"</div>
                        <div style={{ display: "flex", gap: 3 }}>
                          {group.items.map((item) => (
                            <div key={item.id} style={{ background: item.color + "22", border: `1px solid ${item.color}44`, borderRadius: 4, padding: "2px 5px", fontSize: 8, color: item.color }}>{item.name}</div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                    {lane.items.map((item, idx) => {
                      if (typeof item === "string") return (
                        <div key={idx} style={{ background: meta.color + "18", border: `1px solid ${meta.color}44`, borderRadius: 5, padding: "3px 8px", fontSize: 10, color: meta.color, animation: "popIn 0.3s ease" }}>{item}</div>
                      );
                      return <ItemChip key={item.id ?? idx} item={item} color={item.color || meta.color} dimmed={item.dimmed} small={item.name?.length > 8} />;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Result box */}
        {result && (
          <div style={{
            background: "#06080f", borderRadius: 12, padding: 14,
            border: "1.5px solid #4ade8066", marginBottom: 14,
            animation: "popIn 0.4s ease",
            boxShadow: "0 0 24px #4ade8022",
          }}>
            <div style={{ fontSize: 9, color: "#4ade80", fontWeight: 800, letterSpacing: 2, marginBottom: 8, textTransform: "uppercase" }}>
              ✅ Terminal Result — {result.label}
            </div>
            {result.type === "list" && (
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {result.items.map((item, i) => (
                  <div key={i} style={{ background: "#4ade8022", border: "1px solid #4ade8044", borderRadius: 5, padding: "3px 10px", fontSize: 10, color: "#4ade80", fontWeight: 700 }}>
                    "{item}"
                  </div>
                ))}
              </div>
            )}
            {result.type === "single" && (
              <div style={{ fontSize: 28, fontWeight: 800, color: "#4ade80" }}>{result.value?.toLocaleString()}</div>
            )}
            {result.type === "optional" && (
              <div style={{ fontSize: 14, fontWeight: 800, color: "#4ade80" }}>Optional[{result.value}]</div>
            )}
            {result.type === "void" && (
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {result.items.map((item, i) => (
                  <div key={i} style={{ background: "#4ade8022", border: "1px solid #4ade8044", borderRadius: 5, padding: "3px 10px", fontSize: 10, color: "#4ade80" }}>
                    println("{item}")
                  </div>
                ))}
              </div>
            )}
            {result.type === "map" && (
              <div style={{ display: "flex", gap: 8 }}>
                {Object.entries(result.groups).map(([k, v]) => (
                  <div key={k} style={{ background: "#080c18", border: "1px solid #4ade8033", borderRadius: 8, padding: "6px 12px" }}>
                    <div style={{ fontSize: 9, color: "#4ade80", fontWeight: 800 }}>{k}</div>
                    <div style={{ fontSize: 8, color: "#64748b" }}>{v.length} items</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div style={{ display: "flex", gap: 8, marginBottom: 14, alignItems: "center" }}>
          <button onClick={running ? reset : runPipeline} style={{
            flex: 1, padding: "12px", borderRadius: 10, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 12, fontWeight: 800, letterSpacing: 1,
            background: running ? "linear-gradient(135deg,#ef4444,#991b1b)" : `linear-gradient(135deg,${pipe.color},#4ade80)`,
            color: "#000", boxShadow: running ? "0 0 20px #ef444444" : `0 0 20px ${pipe.color}44`,
          }}>{running ? "⏹ STOP" : `▶ RUN — ${pipe.label}`}</button>
          <button onClick={reset} style={{ padding: "12px 14px", borderRadius: 10, border: "1px solid #1a2535", background: "#06080f", color: "#4a6080", cursor: "pointer", fontFamily: "inherit", fontSize: 10 }}>RESET</button>
          <div style={{ display: "flex", alignItems: "center", gap: 6, background: "#06080f", border: "1px solid #1a2535", borderRadius: 10, padding: "8px 12px" }}>
            <span style={{ fontSize: 9, color: "#2a3a50" }}>SPEED</span>
            {[{v:0.4,l:"🐢"},{v:1,l:"🚶"},{v:2,l:"🚀"}].map((s) => (
              <button key={s.v} onClick={() => setSpeed(s.v)} style={{
                padding: "3px 8px", borderRadius: 5, border: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 9, fontWeight: 700,
                background: speed === s.v ? pipe.color + "22" : "transparent",
                color: speed === s.v ? pipe.color : "#2a3a50",
                border: `1px solid ${speed === s.v ? pipe.color + "44" : "transparent"}`,
              }}>{s.l}</button>
            ))}
          </div>
        </div>

        {/* Log */}
        <div style={{ background: "#06080f", borderRadius: 12, border: "1px solid #1a2535", padding: 12, minHeight: 110 }}>
          <div style={{ fontSize: 9, letterSpacing: 4, color: "#1a2535", marginBottom: 8, textTransform: "uppercase" }}>▸ Pipeline Log</div>
          {log.length === 0 && <div style={{ color: "#1a2535", fontSize: 10 }}>Select a pipeline and press RUN...</div>}
          {log.map((entry) => (
            <div key={entry.id} style={{ fontSize: 10, color: logColors[entry.type] || "#64748b", marginBottom: 3, display: "flex", gap: 6, animation: "fadeIn 0.2s ease" }}>
              <span style={{ color: "#1a2535" }}>›</span>{entry.msg}
            </div>
          ))}
        </div>

        {/* Op reference cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 7, marginTop: 14 }}>
          {Object.entries(OP_META).map(([op, meta]) => (
            <div key={op} style={{ background: "#06080f", border: `1px solid ${meta.color}18`, borderRadius: 8, padding: "8px 10px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
                <div style={{ fontSize: 8, background: meta.color + "22", color: meta.color, border: `1px solid ${meta.color}44`, borderRadius: 3, padding: "1px 5px", fontWeight: 800 }}>{meta.badge}</div>
                <div style={{ fontSize: 8, color: TYPE_COLORS[meta.type], fontWeight: 600 }}>{meta.type}</div>
              </div>
              <div style={{ fontSize: 9, color: meta.color, fontWeight: 800 }}>.{op}()</div>
            </div>
          ))}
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
