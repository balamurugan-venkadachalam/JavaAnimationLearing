import { useState, useRef, useCallback } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─────────────────────────────────────────────────────────────────────────────
// DATA
// ─────────────────────────────────────────────────────────────────────────────

const OVERLOAD_CALLS = [
  {
    id: 0,
    call: 'print("Hello")',
    args: [{ val: '"Hello"', type: "String", color: "#22d3ee" }],
    resolvedMethod: "print(String s)",
    resolution: "compile-time",
    output: "Hello",
    color: "#22d3ee",
  },
  {
    id: 1,
    call: "print(42)",
    args: [{ val: "42", type: "int", color: "#4ade80" }],
    resolvedMethod: "print(int n)",
    resolution: "compile-time",
    output: "42",
    color: "#4ade80",
  },
  {
    id: 2,
    call: 'print("Hi", 3)',
    args: [
      { val: '"Hi"', type: "String", color: "#22d3ee" },
      { val: "3",    type: "int",    color: "#4ade80" },
    ],
    resolvedMethod: "print(String s, int n)",
    resolution: "compile-time",
    output: "Hi Hi Hi",
    color: "#a78bfa",
  },
  {
    id: 3,
    call: "print(3.14)",
    args: [{ val: "3.14", type: "double", color: "#fb923c" }],
    resolvedMethod: "print(double d)",
    resolution: "compile-time",
    output: "3.14",
    color: "#fb923c",
  },
];

const OVERLOAD_METHODS = [
  { sig: "print(String s)",       color: "#22d3ee", body: 'System.out.println(s);' },
  { sig: "print(int n)",          color: "#4ade80", body: 'System.out.println(n);' },
  { sig: "print(String s, int n)",color: "#a78bfa", body: 'for(int i=0;i<n;i++) print(s);' },
  { sig: "print(double d)",       color: "#fb923c", body: 'System.out.println(d);' },
];

const OVERRIDE_SCENARIO = [
  {
    id: 0,
    refType: "Animal",
    runtimeType: "Dog",
    call: "animal.speak()",
    method: "Dog.speak()",
    output: "Woof! 🐕",
    color: "#facc15",
    icon: "🐕",
    resolution: "runtime",
  },
  {
    id: 1,
    refType: "Animal",
    runtimeType: "Cat",
    call: "animal.speak()",
    method: "Cat.speak()",
    output: "Meow! 🐱",
    color: "#f472b6",
    icon: "🐱",
    resolution: "runtime",
  },
  {
    id: 2,
    refType: "Animal",
    runtimeType: "Bird",
    call: "animal.speak()",
    method: "Bird.speak()",
    output: "Tweet! 🐦",
    color: "#4ade80",
    icon: "🐦",
    resolution: "runtime",
  },
];

const COMPARE_ROWS = [
  { aspect: "Also called",        overload: "Compile-time / Static polymorphism", override: "Runtime / Dynamic polymorphism" },
  { aspect: "Resolved at",        overload: "Compile time",                       override: "Runtime (JVM dispatch)" },
  { aspect: "Method name",        overload: "Same",                               override: "Same" },
  { aspect: "Parameters",         overload: "Must differ (type/count/order)",     override: "Must be identical" },
  { aspect: "Return type",        overload: "Can differ",                         override: "Same (or covariant)" },
  { aspect: "Access modifier",    overload: "Can differ",                         override: "Cannot be more restrictive" },
  { aspect: "Inheritance needed", overload: "No — same class",                    override: "Yes — parent→child" },
  { aspect: "@Override",          overload: "Not applicable",                     override: "Strongly recommended" },
  { aspect: "Exceptions",         overload: "No restriction",                     override: "Cannot add new checked exceptions" },
  { aspect: "static methods",     overload: "Can overload static",                override: "Cannot override static (method hiding)" },
  { aspect: "private methods",    overload: "Can overload private",               override: "Cannot override private" },
];

// ─────────────────────────────────────────────────────────────────────────────
// OVERLOADING DEMO
// ─────────────────────────────────────────────────────────────────────────────
function OverloadingDemo() {
  const [running, setRunning]         = useState(false);
  const [activeCall, setActiveCall]   = useState(null);
  const [activeMethod, setActiveMethod] = useState(null);
  const [completedCalls, setCompletedCalls] = useState([]);
  const [phase, setPhase]             = useState("idle"); // idle | dispatching | resolved | output
  const [log, setLog]                 = useState([]);
  const [outputBubble, setOutputBubble] = useState(null);
  const [speed, setSpeed]             = useState(1);
  const stopRef = useRef(false);
  const T = useCallback((ms) => ms / speed, [speed]);

  const addLog = (msg, color = "#64748b") =>
    setLog((l) => [...l.slice(-6), { msg, color, id: Date.now() + Math.random() }]);

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setActiveCall(null);
    setActiveMethod(null);
    setCompletedCalls([]);
    setPhase("idle");
    setLog([]);
    setOutputBubble(null);
  };

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setCompletedCalls([]);
    setLog([]);

    addLog("Compiler resolves overloaded methods by signature at compile time", "#64748b");
    await sleep(T(500));

    for (const call of OVERLOAD_CALLS) {
      if (stopRef.current) return setRunning(false);

      setActiveCall(call.id);
      setActiveMethod(null);
      setOutputBubble(null);
      setPhase("dispatching");

      addLog(
        `▶ ${call.call}  →  checking arg types: ${call.args.map((a) => a.type).join(", ")}`,
        call.color
      );
      await sleep(T(700));

      setActiveMethod(call.resolvedMethod);
      setPhase("resolved");
      addLog(`  ✅ Compiler picks: ${call.resolvedMethod}  (compile-time)`, call.color);
      await sleep(T(750));

      setOutputBubble({ text: call.output, color: call.color });
      setPhase("output");
      addLog(`  📢 Output: "${call.output}"`, "#4ade80");
      await sleep(T(600));

      setCompletedCalls((c) => [...c, call.id]);
      setActiveCall(null);
      setActiveMethod(null);
      setOutputBubble(null);
      setPhase("idle");
      await sleep(T(350));
    }

    addLog("✅ All 4 calls resolved — same name, different signatures!", "#4ade80");
    setRunning(false);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

      {/* Header pill */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22d3ee", boxShadow: "0 0 8px #22d3ee" }} />
        <span style={{ fontSize: 10, fontWeight: 800, color: "#22d3ee", letterSpacing: 2 }}>COMPILE-TIME POLYMORPHISM</span>
        <span style={{ fontSize: 9, color: "#1a3050", marginLeft: 4 }}>resolved by javac, not JVM</span>
      </div>

      {/* Method signatures in class */}
      <div style={{ background: "#06080f", border: "1px solid #1a3050", borderRadius: 12, padding: 12 }}>
        <div style={{ fontSize: 9, color: "#22d3ee88", letterSpacing: 2, marginBottom: 8, textTransform: "uppercase" }}>
          class Printer {"{"} — same class, 4 overloads
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {OVERLOAD_METHODS.map((m) => {
            const isActive = activeMethod === m.sig;
            const isDone   = completedCalls.some((id) => OVERLOAD_CALLS[id].resolvedMethod === m.sig);
            return (
              <div key={m.sig} style={{
                display: "flex", alignItems: "center", gap: 8,
                background: isActive ? m.color + "1a" : "transparent",
                border: `1px solid ${isActive ? m.color : isDone ? m.color + "33" : "transparent"}`,
                borderRadius: 8, padding: "6px 10px",
                transition: "all 0.3s",
                boxShadow: isActive ? `0 0 16px ${m.color}33` : "none",
              }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: isActive ? m.color : isDone ? m.color + "88" : "#1a2535", flexShrink: 0, transition: "all 0.3s" }} />
                <code style={{ fontSize: 10, color: isActive ? m.color : isDone ? m.color + "cc" : "#2a3a50", fontFamily: "inherit", fontWeight: 700, flex: 1 }}>
                  void {m.sig}
                </code>
                <code style={{ fontSize: 9, color: isActive ? m.color + "aa" : "#1a2535", fontFamily: "inherit" }}>
                  {"{ "}{m.body}{" }"}
                </code>
                {isActive && (
                  <div style={{ fontSize: 9, color: m.color, fontWeight: 800, animation: "pulse 0.6s ease infinite", marginLeft: 4 }}>
                    ← MATCH
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: 9, color: "#1a2535", marginTop: 6 }}>{"}"}</div>
      </div>

      {/* Calls */}
      <div style={{ background: "#06080f", border: "1px solid #1a3050", borderRadius: 12, padding: 12 }}>
        <div style={{ fontSize: 9, color: "#64748b88", letterSpacing: 2, marginBottom: 8, textTransform: "uppercase" }}>Call site</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {OVERLOAD_CALLS.map((call) => {
            const isActive = activeCall === call.id;
            const isDone   = completedCalls.includes(call.id);
            return (
              <div key={call.id} style={{
                background: isActive ? call.color + "22" : isDone ? call.color + "0a" : "#080c18",
                border: `1.5px solid ${isActive ? call.color : isDone ? call.color + "55" : "#1a2535"}`,
                borderRadius: 10, padding: "8px 12px",
                boxShadow: isActive ? `0 0 20px ${call.color}44` : "none",
                transition: "all 0.3s",
                animation: isActive ? "callPop 0.3s ease" : "none",
                position: "relative",
              }}>
                {/* Args chips */}
                <div style={{ display: "flex", gap: 3, marginBottom: 4, flexWrap: "wrap" }}>
                  {call.args.map((a, i) => (
                    <div key={i} style={{ background: a.color + "22", border: `1px solid ${a.color}55`, borderRadius: 4, padding: "1px 6px", fontSize: 8, color: a.color, fontWeight: 700 }}>
                      {a.val}<span style={{ color: a.color + "66", marginLeft: 3 }}>:{a.type}</span>
                    </div>
                  ))}
                </div>
                <code style={{ fontSize: 10, color: isActive ? call.color : isDone ? call.color + "aa" : "#2a3a50", fontFamily: "inherit", fontWeight: 800 }}>
                  {call.call}
                </code>
                {isDone && !isActive && (
                  <div style={{ fontSize: 7, color: call.color + "88", marginTop: 2 }}>→ {call.resolvedMethod.split("(")[0]}(…)</div>
                )}
                {/* Output bubble */}
                {isActive && outputBubble && (
                  <div style={{
                    position: "absolute", top: -28, left: "50%", transform: "translateX(-50%)",
                    background: outputBubble.color + "22", border: `1px solid ${outputBubble.color}66`,
                    borderRadius: 6, padding: "2px 8px", fontSize: 9, color: outputBubble.color, fontWeight: 800,
                    whiteSpace: "nowrap", animation: "popIn 0.25s ease", pointerEvents: "none",
                  }}>
                    📢 "{outputBubble.text}"
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Log */}
      <div style={{ background: "#06080f", border: "1px solid #0f1620", borderRadius: 10, padding: 10, minHeight: 70 }}>
        {log.length === 0 && <div style={{ color: "#1a2535", fontSize: 10 }}>Press RUN to watch the compiler resolve each call...</div>}
        {log.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: l.color, marginBottom: 3, animation: "fadeIn 0.2s ease" }}>
            <span style={{ color: "#1a2535" }}>›</span> {l.msg}
          </div>
        ))}
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <button onClick={running ? reset : run} style={{
          flex: 1, padding: "10px", borderRadius: 9, border: "none", cursor: "pointer",
          fontFamily: "inherit", fontSize: 11, fontWeight: 800,
          background: running ? "#ef444422" : "linear-gradient(135deg, #22d3ee, #818cf8)",
          color: running ? "#ef4444" : "#000",
          border: `1px solid ${running ? "#ef444433" : "transparent"}`,
        }}>{running ? "⏹ STOP" : "▶ RUN — Overloading"}</button>
        <button onClick={reset} style={{ padding: "10px 14px", borderRadius: 9, border: "1px solid #1a2535", background: "transparent", color: "#4a6080", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
        <div style={{ display: "flex", gap: 4, background: "#06080f", border: "1px solid #1a2535", borderRadius: 8, padding: "4px 8px" }}>
          {[{v:0.5,l:"🐢"},{v:1,l:"▶"},{v:2,l:"🚀"}].map((s) => (
            <button key={s.v} onClick={() => setSpeed(s.v)} style={{
              padding: "3px 7px", borderRadius: 5, border: "none", cursor: "pointer",
              fontFamily: "inherit", fontSize: 9, fontWeight: 700,
              background: speed === s.v ? "#22d3ee22" : "transparent",
              color: speed === s.v ? "#22d3ee" : "#2a3a50",
            }}>{s.l}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// OVERRIDING DEMO
// ─────────────────────────────────────────────────────────────────────────────
function OverridingDemo() {
  const [running, setRunning]         = useState(false);
  const [activeAnimal, setActiveAnimal] = useState(null);
  const [vtableStep, setVtableStep]   = useState(null); // null | "lookup" | "resolved"
  const [phase, setPhase]             = useState("idle");
  const [log, setLog]                 = useState([]);
  const [outputBubble, setOutputBubble] = useState(null);
  const [completed, setCompleted]     = useState([]);
  const [speed, setSpeed]             = useState(1);
  const stopRef = useRef(false);
  const T = useCallback((ms) => ms / speed, [speed]);

  const addLog = (msg, color = "#64748b") =>
    setLog((l) => [...l.slice(-7), { msg, color, id: Date.now() + Math.random() }]);

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setActiveAnimal(null);
    setVtableStep(null);
    setPhase("idle");
    setLog([]);
    setOutputBubble(null);
    setCompleted([]);
  };

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setCompleted([]);
    setLog([]);

    addLog("JVM uses vtable (virtual dispatch table) at runtime", "#64748b");
    await sleep(T(500));

    for (const scenario of OVERRIDE_SCENARIO) {
      if (stopRef.current) return setRunning(false);

      setActiveAnimal(scenario.id);
      setVtableStep(null);
      setOutputBubble(null);
      setPhase("call");
      addLog(`▶ ${scenario.call}  — ref type: Animal, runtime type: ${scenario.runtimeType}`, scenario.color);
      await sleep(T(700));

      setVtableStep("lookup");
      setPhase("lookup");
      addLog(`  JVM → vtable lookup: what is the runtime type of this object?`, "#64748b");
      await sleep(T(800));

      setVtableStep("resolved");
      setPhase("resolved");
      addLog(`  Runtime type = ${scenario.runtimeType} → dispatch to ${scenario.method}`, scenario.color);
      await sleep(T(750));

      setOutputBubble({ text: scenario.output, color: scenario.color });
      setPhase("output");
      addLog(`  📢 Output: "${scenario.output}"`, "#4ade80");
      await sleep(T(650));

      setCompleted((c) => [...c, scenario.id]);
      setActiveAnimal(null);
      setVtableStep(null);
      setOutputBubble(null);
      setPhase("idle");
      await sleep(T(350));
    }

    addLog("✅ Same method name — 3 different runtime behaviours. Dynamic dispatch!", "#4ade80");
    setRunning(false);
  };

  const HIERARCHY = [
    { id: "Animal", color: "#64748b", x: 50, y: 10, methods: ["speak() — abstract"] },
    { id: "Dog",    color: "#facc15", x: 20, y: 55, methods: ["@Override speak()"] },
    { id: "Cat",    color: "#f472b6", x: 50, y: 55, methods: ["@Override speak()"] },
    { id: "Bird",   color: "#4ade80", x: 80, y: 55, methods: ["@Override speak()"] },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>

      {/* Header pill */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#f43f5e", boxShadow: "0 0 8px #f43f5e" }} />
        <span style={{ fontSize: 10, fontWeight: 800, color: "#f43f5e", letterSpacing: 2 }}>RUNTIME POLYMORPHISM</span>
        <span style={{ fontSize: 9, color: "#1a3050", marginLeft: 4 }}>resolved by JVM via vtable dispatch</span>
      </div>

      {/* Class hierarchy + vtable */}
      <div style={{ display: "flex", gap: 10 }}>
        {/* Hierarchy tree */}
        <div style={{ flex: 1, background: "#06080f", border: "1px solid #1a3050", borderRadius: 12, padding: 10 }}>
          <div style={{ fontSize: 9, color: "#64748b88", letterSpacing: 2, marginBottom: 6, textTransform: "uppercase" }}>Inheritance hierarchy</div>
          <svg viewBox="0 0 100 75" style={{ width: "100%", height: 140 }}>
            {/* Edges */}
            {[{from:"Animal",to:"Dog"},{from:"Animal",to:"Cat"},{from:"Animal",to:"Bird"}].map((e) => {
              const f = HIERARCHY.find(n=>n.id===e.from);
              const t = HIERARCHY.find(n=>n.id===e.to);
              return <line key={e.to} x1={f.x} y1={f.y+7} x2={t.x} y2={t.y-4}
                stroke={t.color+"55"} strokeWidth="0.7" strokeDasharray="2,1" />;
            })}
            {HIERARCHY.map((n) => {
              const isActive = activeAnimal !== null && OVERRIDE_SCENARIO[activeAnimal]?.runtimeType === n.id;
              const isDone   = completed.some((id) => OVERRIDE_SCENARIO[id].runtimeType === n.id);
              return (
                <g key={n.id}>
                  <rect x={n.x-12} y={n.y-5} width={24} height={12} rx="3"
                    fill={isActive ? n.color+"33" : isDone ? n.color+"18" : "#080c18"}
                    stroke={isActive ? n.color : n.color+"44"} strokeWidth={isActive ? "1.2" : "0.6"}
                    style={{ filter: isActive ? `drop-shadow(0 0 4px ${n.color})` : "none", transition: "all 0.3s" }}
                  />
                  <text x={n.x} y={n.y+1} textAnchor="middle" fill={isActive ? n.color : n.color+"aa"} fontSize="3.5" fontWeight="bold">{n.id}</text>
                  <text x={n.x} y={n.y+5} textAnchor="middle" fill={isActive ? n.color+"cc" : n.color+"44"} fontSize="2.3">{n.methods[0]}</text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* vtable panel */}
        <div style={{ flex: 1, background: "#06080f", border: "1px solid #1a3050", borderRadius: 12, padding: 10 }}>
          <div style={{ fontSize: 9, color: "#64748b88", letterSpacing: 2, marginBottom: 6, textTransform: "uppercase" }}>vtable (virtual dispatch table)</div>
          {OVERRIDE_SCENARIO.map((s) => {
            const isLooking   = vtableStep === "lookup"   && activeAnimal === s.id;
            const isResolved  = vtableStep === "resolved" && activeAnimal === s.id;
            const isDone      = completed.includes(s.id);
            return (
              <div key={s.id} style={{
                display: "flex", alignItems: "center", gap: 8, marginBottom: 5,
                background: isResolved ? s.color + "1a" : isLooking ? s.color + "0d" : "transparent",
                border: `1px solid ${isResolved ? s.color : isLooking ? s.color + "55" : "#1a2535"}`,
                borderRadius: 8, padding: "6px 10px",
                transition: "all 0.35s",
                boxShadow: isResolved ? `0 0 14px ${s.color}33` : "none",
              }}>
                <span style={{ fontSize: 14 }}>{s.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 9, color: isDone || isResolved ? s.color : "#2a3a50", fontWeight: 700 }}>{s.runtimeType}</div>
                  <div style={{ fontSize: 8, color: isDone || isResolved ? s.color + "88" : "#1a2535" }}>speak() → {s.method}</div>
                </div>
                {isResolved && (
                  <div style={{ fontSize: 9, color: s.color, fontWeight: 800, animation: "pulse 0.6s ease infinite" }}>DISPATCH →</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Animals at call site */}
      <div style={{ background: "#06080f", border: "1px solid #1a3050", borderRadius: 12, padding: 12 }}>
        <div style={{ fontSize: 9, color: "#64748b88", letterSpacing: 2, marginBottom: 8, textTransform: "uppercase" }}>
          Animal refs — compile type = Animal, runtime type = ???
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {OVERRIDE_SCENARIO.map((s) => {
            const isActive = activeAnimal === s.id;
            const isDone   = completed.includes(s.id);
            return (
              <div key={s.id} style={{
                background: isActive ? s.color + "22" : isDone ? s.color + "0d" : "#080c18",
                border: `1.5px solid ${isActive ? s.color : isDone ? s.color + "44" : "#1a2535"}`,
                borderRadius: 12, padding: "10px 14px", textAlign: "center", minWidth: 80,
                boxShadow: isActive ? `0 0 24px ${s.color}44` : "none",
                transition: "all 0.3s",
                position: "relative",
              }}>
                <div style={{ fontSize: 26, marginBottom: 3 }}>{s.icon}</div>
                <div style={{ fontSize: 9, color: "#64748b", marginBottom: 1 }}>Animal ref</div>
                <div style={{ fontSize: 10, color: isActive ? s.color : isDone ? s.color + "aa" : "#2a3a50", fontWeight: 800 }}>{s.runtimeType}</div>
                {isDone && !isActive && (
                  <div style={{ fontSize: 8, color: s.color + "88", marginTop: 2 }}>→ {s.output}</div>
                )}
                {/* Output bubble */}
                {isActive && outputBubble && (
                  <div style={{
                    position: "absolute", top: -30, left: "50%", transform: "translateX(-50%)",
                    background: outputBubble.color + "22", border: `1px solid ${outputBubble.color}66`,
                    borderRadius: 7, padding: "3px 10px", fontSize: 10, color: outputBubble.color, fontWeight: 800,
                    whiteSpace: "nowrap", animation: "popIn 0.25s ease", pointerEvents: "none",
                  }}>
                    📢 {outputBubble.text}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Log */}
      <div style={{ background: "#06080f", border: "1px solid #0f1620", borderRadius: 10, padding: 10, minHeight: 70 }}>
        {log.length === 0 && <div style={{ color: "#1a2535", fontSize: 10 }}>Press RUN to watch the JVM dispatch at runtime...</div>}
        {log.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: l.color, marginBottom: 3, animation: "fadeIn 0.2s ease" }}>
            <span style={{ color: "#1a2535" }}>›</span> {l.msg}
          </div>
        ))}
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <button onClick={running ? reset : run} style={{
          flex: 1, padding: "10px", borderRadius: 9, border: "none", cursor: "pointer",
          fontFamily: "inherit", fontSize: 11, fontWeight: 800,
          background: running ? "#ef444422" : "linear-gradient(135deg, #f43f5e, #fb923c)",
          color: running ? "#ef4444" : "#000",
          border: `1px solid ${running ? "#ef444433" : "transparent"}`,
        }}>{running ? "⏹ STOP" : "▶ RUN — Overriding"}</button>
        <button onClick={reset} style={{ padding: "10px 14px", borderRadius: 9, border: "1px solid #1a2535", background: "transparent", color: "#4a6080", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
        <div style={{ display: "flex", gap: 4, background: "#06080f", border: "1px solid #1a2535", borderRadius: 8, padding: "4px 8px" }}>
          {[{v:0.5,l:"🐢"},{v:1,l:"▶"},{v:2,l:"🚀"}].map((s) => (
            <button key={s.v} onClick={() => setSpeed(s.v)} style={{
              padding: "3px 7px", borderRadius: 5, border: "none", cursor: "pointer",
              fontFamily: "inherit", fontSize: 9, fontWeight: 700,
              background: speed === s.v ? "#f43f5e22" : "transparent",
              color: speed === s.v ? "#f43f5e" : "#2a3a50",
            }}>{s.l}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPARISON TABLE
// ─────────────────────────────────────────────────────────────────────────────
function CompareTable() {
  const [hover, setHover] = useState(null);
  return (
    <div style={{ background: "#06080f", borderRadius: 14, overflow: "hidden", border: "1px solid #1a2535" }}>
      {/* thead */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", background: "#0a0d1a" }}>
        <div style={{ padding: "10px 14px", fontSize: 9, color: "#2a3a50", fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>Aspect</div>
        <div style={{ padding: "10px 14px", fontSize: 9, color: "#22d3ee", fontWeight: 800, letterSpacing: 2, textTransform: "uppercase", borderLeft: "1px solid #1a2535" }}>
          🔵 Overloading
        </div>
        <div style={{ padding: "10px 14px", fontSize: 9, color: "#f43f5e", fontWeight: 800, letterSpacing: 2, textTransform: "uppercase", borderLeft: "1px solid #1a2535" }}>
          🔴 Overriding
        </div>
      </div>
      {/* rows */}
      {COMPARE_ROWS.map((row, i) => (
        <div key={i}
          onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
          style={{
            display: "grid", gridTemplateColumns: "1fr 1fr 1fr",
            borderTop: "1px solid #0f1520",
            background: hover === i ? "#0d1220" : "transparent",
            transition: "background 0.2s",
          }}>
          <div style={{ padding: "8px 14px", fontSize: 9, color: "#4a6080", fontWeight: 700 }}>{row.aspect}</div>
          <div style={{ padding: "8px 14px", fontSize: 9, color: "#22d3ee99", borderLeft: "1px solid #0f1520" }}>{row.overload}</div>
          <div style={{ padding: "8px 14px", fontSize: 9, color: "#f43f5e99", borderLeft: "1px solid #0f1520" }}>{row.override}</div>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN
// ─────────────────────────────────────────────────────────────────────────────
export default function OverloadVsOverride() {
  const [tab, setTab] = useState("both"); // both | overloading | overriding | compare

  return (
    <div style={{
      minHeight: "100vh",
      background: "#02030a",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "26px 12px",
    }}>
      {/* ── HEADER ── */}
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div style={{ fontSize: 9, letterSpacing: 6, color: "#1a2535", marginBottom: 5, textTransform: "uppercase" }}>Java OOP</div>
        <h1 style={{
          fontSize: "clamp(20px, 4.5vw, 38px)", fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #22d3ee 30%, #f43f5e 70%)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>Overloading vs Overriding</h1>
        <p style={{ color: "#1a3050", fontSize: 10, marginTop: 5 }}>
          Compile-time polymorphism &nbsp;·&nbsp; Runtime polymorphism &nbsp;·&nbsp; vtable dispatch
        </p>
      </div>

      {/* ── QUICK REFERENCE CARDS ── */}
      <div style={{ display: "flex", gap: 8, marginBottom: 18, width: "100%", maxWidth: 860, flexWrap: "wrap" }}>
        {[
          {
            side: "OVERLOADING", color: "#22d3ee", icon: "🔵",
            rule: "Same class · Same name · Different parameters",
            when: "Compile time",
            tag: "Static polymorphism",
            items: ["Different param types", "Different param count", "Different param order", "Return type alone ≠ overload"],
          },
          {
            side: "OVERRIDING", color: "#f43f5e", icon: "🔴",
            rule: "Parent & child · Same name · Same parameters",
            when: "Runtime (JVM vtable)",
            tag: "Dynamic polymorphism",
            items: ["Must use @Override", "Cannot narrow access modifier", "Cannot add checked exceptions", "static / private methods can't be overridden"],
          },
        ].map((c) => (
          <div key={c.side} style={{ flex: 1, minWidth: 200, background: "#0a0d1a", border: `1.5px solid ${c.color}33`, borderRadius: 14, padding: 14,
            background: `linear-gradient(135deg, ${c.color}08, #0a0d1a)` }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 18 }}>{c.icon}</span>
              <div>
                <div style={{ fontSize: 11, fontWeight: 800, color: c.color }}>{c.side}</div>
                <div style={{ fontSize: 8, color: c.color + "66" }}>{c.tag}</div>
              </div>
              <div style={{ marginLeft: "auto", background: c.color + "22", border: `1px solid ${c.color}44`, borderRadius: 5, padding: "2px 8px", fontSize: 8, color: c.color, fontWeight: 800 }}>
                ⏱ {c.when}
              </div>
            </div>
            <div style={{ fontSize: 9, color: "#4a6080", marginBottom: 8, padding: "5px 8px", background: c.color + "0a", borderRadius: 6, border: `1px solid ${c.color}22` }}>
              {c.rule}
            </div>
            {c.items.map((item, i) => (
              <div key={i} style={{ fontSize: 9, color: "#2a3a50", marginBottom: 3, display: "flex", gap: 5 }}>
                <span style={{ color: c.color + "66" }}>·</span>{item}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* ── TAB NAV ── */}
      <div style={{ display: "flex", gap: 4, marginBottom: 16, background: "#080c18", borderRadius: 10, padding: 4, border: "1px solid #1a2535" }}>
        {[
          { v: "both",       l: "⚡ Side by Side"    },
          { v: "overloading",l: "🔵 Overloading"     },
          { v: "overriding", l: "🔴 Overriding"      },
          { v: "compare",    l: "⚖️ Full Comparison"  },
        ].map(({ v, l }) => (
          <button key={v} onClick={() => setTab(v)} style={{
            padding: "7px 14px", borderRadius: 7, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 10, fontWeight: 700,
            background: tab === v ? "#1e3050" : "transparent",
            color: tab === v ? "#e2e8f0" : "#2a3a50",
            transition: "all 0.2s",
          }}>{l}</button>
        ))}
      </div>

      {/* ── CONTENT ── */}
      <div style={{ width: "100%", maxWidth: 860 }}>

        {/* SIDE BY SIDE */}
        {tab === "both" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <OverloadingDemo />
            <OverridingDemo />
          </div>
        )}

        {/* OVERLOADING ONLY */}
        {tab === "overloading" && (
          <div style={{ maxWidth: 560, margin: "0 auto" }}>
            {/* Code */}
            <div style={{ background: "#06080f", border: "1px solid #22d3ee22", borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <div style={{ fontSize: 9, color: "#22d3ee", letterSpacing: 2, marginBottom: 8, textTransform: "uppercase", fontWeight: 800 }}>Full Code Example</div>
              <pre style={{ margin: 0, fontSize: 10, lineHeight: 1.9, color: "#4a6080", fontFamily: "inherit", whiteSpace: "pre-wrap" }}>{`class Printer {
    // ✅ Same name — different param types
    void print(String s)             { System.out.println(s); }
    void print(int n)                { System.out.println(n); }
    void print(double d)             { System.out.println(d); }
    void print(String s, int times)  {
        for (int i = 0; i < times; i++) print(s);
    }

    // ❌ NOT valid — return type alone ≠ overload
    // int print(String s) { return 0; } // compile error!
}`}</pre>
            </div>
            <OverloadingDemo />
          </div>
        )}

        {/* OVERRIDING ONLY */}
        {tab === "overriding" && (
          <div style={{ maxWidth: 620, margin: "0 auto" }}>
            {/* Code */}
            <div style={{ background: "#06080f", border: "1px solid #f43f5e22", borderRadius: 12, padding: 14, marginBottom: 14 }}>
              <div style={{ fontSize: 9, color: "#f43f5e", letterSpacing: 2, marginBottom: 8, textTransform: "uppercase", fontWeight: 800 }}>Full Code Example</div>
              <pre style={{ margin: 0, fontSize: 10, lineHeight: 1.9, color: "#4a6080", fontFamily: "inherit", whiteSpace: "pre-wrap" }}>{`abstract class Animal {
    abstract void speak(); // contract — must override
    void breathe() { System.out.println("Breathing..."); } // not abstract
}

class Dog extends Animal {
    @Override          // ✅ strongly recommended
    void speak() { System.out.println("Woof! 🐕"); }
}
class Cat extends Animal {
    @Override
    void speak() { System.out.println("Meow! 🐱"); }
}
class Bird extends Animal {
    @Override
    void speak() { System.out.println("Tweet! 🐦"); }
}

// Usage — runtime dispatch:
Animal a = new Dog();  // ref type = Animal, runtime = Dog
a.speak();             // → "Woof!" decided at RUNTIME by JVM`}</pre>
            </div>
            <OverridingDemo />
          </div>
        )}

        {/* COMPARISON */}
        {tab === "compare" && (
          <div>
            <CompareTable />
            {/* Tricky interview cases */}
            <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {[
                { title: "⚠️ Can we overload AND override?", color: "#facc15",
                  body: "Yes! A child class can overload inherited methods (different params) AND override them (same params). They're independent concepts." },
                { title: "⚠️ static methods?", color: "#fb923c",
                  body: "Static methods can be OVERLOADED (same class, diff params) but NOT overridden — they use method hiding instead, resolved at compile time." },
                { title: "⚠️ Return type in overriding?", color: "#a78bfa",
                  body: "Covariant return types allowed since Java 5 — child can return a subtype of parent's return type. E.g. parent returns Animal, child can return Dog." },
                { title: "⚠️ Constructor overloading?", color: "#22d3ee",
                  body: "Constructors can be OVERLOADED (this() chaining) but NEVER overridden — constructors are not inherited by child classes." },
              ].map((card) => (
                <div key={card.title} style={{ background: "#0a0d1a", border: `1px solid ${card.color}22`, borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10, color: card.color, fontWeight: 800, marginBottom: 5 }}>{card.title}</div>
                  <div style={{ fontSize: 9, color: "#4a6080", lineHeight: 1.7 }}>{card.body}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn  { from{opacity:0;transform:translateX(-4px)}to{opacity:1;transform:translateX(0)} }
        @keyframes popIn   { from{opacity:0;transform:scale(0.7) translateY(4px)}to{opacity:1;transform:scale(1) translateY(0)} }
        @keyframes pulse   { 0%,100%{opacity:1}50%{opacity:0.4} }
        @keyframes callPop { 0%{transform:scale(1)}50%{transform:scale(1.06)}100%{transform:scale(1)} }
      `}</style>
    </div>
  );
}
