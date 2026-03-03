import { useState, useEffect, useRef, useCallback } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BUFFER_MAX = 5;
const ITEM_COLORS = ["#f43f5e","#fb923c","#facc15","#4ade80","#22d3ee","#818cf8","#e879f9","#f472b6"];

let itemCounter = 0;
function newItem() {
  const id = itemCounter++;
  return { id, color: ITEM_COLORS[id % ITEM_COLORS.length], label: `P${id + 1}` };
}

const METHOD_INFO = {
  wait:      { color: "#818cf8", icon: "💤", desc: "Thread releases lock & sleeps until notified" },
  notify:    { color: "#facc15", icon: "🔔", desc: "Wakes ONE waiting thread" },
  notifyAll: { color: "#fb923c", icon: "📣", desc: "Wakes ALL waiting threads" },
  sleep:     { color: "#22d3ee", icon: "⏱",  desc: "Pauses thread — does NOT release lock" },
  synchronized: { color: "#4ade80", icon: "🔒", desc: "Acquires monitor lock on shared object" },
};

export default function ProducerConsumer() {
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(0.15);
  const [buffer, setBuffer] = useState([]);
  const [producerState, setProducerState] = useState({ status: "idle", method: null, item: null });
  const [consumerState, setConsumerState] = useState({ status: "idle", method: null, item: null });
  const [log, setLog] = useState([]);
  const [stats, setStats] = useState({ produced: 0, consumed: 0, producerWaits: 0, consumerWaits: 0 });
  const [highlight, setHighlight] = useState(null);
  const [activeMethod, setActiveMethod] = useState(null);
  const [callout, setCallout] = useState(null);
  const [lockedBy, setLockedBy] = useState(null); // "producer" | "consumer" | null
  const stopRef = useRef(false);
  const bufferRef = useRef([]);
  const speedRef = useRef(1);

  useEffect(() => { speedRef.current = speed; }, [speed]);

  const T = useCallback((base) => base / speedRef.current, []);

  const addLog = (msg, type = "info", method = null) => {
    setLog((l) => [...l.slice(-10), { msg, type, method, id: Date.now() + Math.random() }]);
    if (method) setActiveMethod(method);
  };

  const showCallout = async (who, text, method, dur = 900) => {
    setCallout({ who, text, method });
    setActiveMethod(method);
    await sleep(T(dur));
    setCallout(null);
    setActiveMethod(null);
  };

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setBuffer([]);
    bufferRef.current = [];
    setProducerState({ status: "idle", method: null, item: null });
    setConsumerState({ status: "idle", method: null, item: null });
    setLog([]);
    setStats({ produced: 0, consumed: 0, producerWaits: 0, consumerWaits: 0 });
    setHighlight(null);
    setActiveMethod(null);
    setCallout(null);
    setLockedBy(null);
    itemCounter = 0;
  };

  // ── Producer loop ──
  const producerLoop = async () => {
    while (!stopRef.current) {
      // Acquire lock
      setProducerState((s) => ({ ...s, status: "acquiring", method: "synchronized" }));
      setLockedBy("producer");
      addLog("Producer: acquiring synchronized lock 🔒", "info", "synchronized");
      await sleep(T(900));

      // Check buffer full
      while (bufferRef.current.length >= BUFFER_MAX && !stopRef.current) {
        setProducerState((s) => ({ ...s, status: "waiting", method: "wait" }));
        setLockedBy(null);
        addLog("Producer: buffer FULL → calling wait() 💤", "warning", "wait");
        await showCallout("producer", "wait() — buffer full!", "wait", 1400);
        setStats((s) => ({ ...s, producerWaits: s.producerWaits + 1 }));
        await sleep(T(1200));
        setLockedBy("producer");
      }
      if (stopRef.current) break;

      // Produce item
      const item = newItem();
      setProducerState((s) => ({ ...s, status: "producing", method: "sleep", item }));
      addLog(`Producer: producing ${item.label} (Thread.sleep) ⏱`, "info", "sleep");
      await showCallout("producer", `sleep() — crafting ${item.label}`, "sleep", 1300);
      await sleep(T(900));

      // Add to buffer
      bufferRef.current = [...bufferRef.current, item];
      setBuffer([...bufferRef.current]);
      setStats((s) => ({ ...s, produced: s.produced + 1 }));
      setProducerState((s) => ({ ...s, status: "produced", method: null }));
      addLog(`Producer: added ${item.label} to buffer [${bufferRef.current.length}/${BUFFER_MAX}]`, "success");
      await sleep(T(700));

      // notify consumer
      setProducerState((s) => ({ ...s, status: "notifying", method: "notify" }));
      addLog("Producer: calling notify() → waking consumer 🔔", "success", "notify");
      await showCallout("producer", "notify() — wake consumer!", "notify", 1300);
      setLockedBy(null);
      await sleep(T(800));

      setProducerState((s) => ({ ...s, status: "idle", method: null, item: null }));
      await sleep(T(700));
    }
  };

  // ── Consumer loop ──
  const consumerLoop = async () => {
    await sleep(T(1100)); // slight offset
    while (!stopRef.current) {
      setConsumerState((s) => ({ ...s, status: "acquiring", method: "synchronized" }));
      setLockedBy("consumer");
      addLog("Consumer: acquiring synchronized lock 🔒", "info", "synchronized");
      await sleep(T(900));

      while (bufferRef.current.length === 0 && !stopRef.current) {
        setConsumerState((s) => ({ ...s, status: "waiting", method: "wait" }));
        setLockedBy(null);
        addLog("Consumer: buffer EMPTY → calling wait() 💤", "warning", "wait");
        await showCallout("consumer", "wait() — buffer empty!", "wait", 1400);
        setStats((s) => ({ ...s, consumerWaits: s.consumerWaits + 1 }));
        await sleep(T(1300));
        setLockedBy("consumer");
      }
      if (stopRef.current) break;

      // Consume item
      const item = bufferRef.current[0];
      bufferRef.current = bufferRef.current.slice(1);
      setBuffer([...bufferRef.current]);
      setConsumerState((s) => ({ ...s, status: "consuming", method: "sleep", item }));
      setStats((s) => ({ ...s, consumed: s.consumed + 1 }));
      addLog(`Consumer: consuming ${item.label} (Thread.sleep) ⏱`, "info", "sleep");
      await showCallout("consumer", `sleep() — consuming ${item.label}`, "sleep", 1300);
      await sleep(T(1000));

      // notifyAll
      setConsumerState((s) => ({ ...s, status: "notifying", method: "notifyAll" }));
      addLog("Consumer: calling notifyAll() → wake all waiting 📣", "success", "notifyAll");
      await showCallout("consumer", "notifyAll() — wake all!", "notifyAll", 1300);
      setLockedBy(null);
      await sleep(T(700));

      setConsumerState((s) => ({ ...s, status: "idle", method: null, item: null }));
      await sleep(T(700));
    }
  };

  const runSimulation = async () => {
    stopRef.current = false;
    setRunning(true);
    bufferRef.current = [];
    setBuffer([]);
    setStats({ produced: 0, consumed: 0, producerWaits: 0, consumerWaits: 0 });
    setLog([]);
    itemCounter = 0;
    addLog("Starting Producer-Consumer with shared buffer (max=5)", "success");
    await sleep(300);
    await Promise.all([producerLoop(), consumerLoop()]);
    setRunning(false);
  };

  useEffect(() => () => { stopRef.current = true; }, []);

  const logColors = { info: "#94a3b8", warning: "#fbbf24", error: "#f87171", success: "#34d399" };

  const ThreadCard = ({ title, state, side }) => {
    const isProducer = side === "producer";
    const accent = isProducer ? "#f43f5e" : "#22d3ee";
    const methodInfo = state.method ? METHOD_INFO[state.method] : null;
    const statusLabels = {
      idle: "IDLE", acquiring: "ACQUIRING LOCK", waiting: "WAITING",
      producing: "PRODUCING", produced: "PRODUCED", notifying: "NOTIFYING",
      consuming: "CONSUMING",
    };

    return (
      <div style={{
        flex: 1,
        background: "#0c111e",
        border: `1px solid ${methodInfo ? methodInfo.color + "66" : accent + "33"}`,
        borderRadius: 16,
        padding: 16,
        position: "relative",
        transition: "border-color 0.3s",
        minWidth: 0,
      }}>
        {/* Glow when active */}
        {state.status !== "idle" && (
          <div style={{
            position: "absolute", inset: 0, borderRadius: 16,
            background: `radial-gradient(ellipse at ${isProducer ? "20%" : "80%"} 30%, ${accent}0a, transparent 70%)`,
            pointerEvents: "none",
          }} />
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <div style={{
            width: 36, height: 36, borderRadius: "50%",
            background: accent + "22",
            border: `2px solid ${accent}`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16,
          }}>
            {isProducer ? "🏭" : "🛒"}
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 800, color: accent, letterSpacing: 2 }}>{title}</div>
            <div style={{ fontSize: 9, color: "#2a3a50" }}>Thread.java</div>
          </div>
          {lockedBy === side && (
            <div style={{
              marginLeft: "auto", fontSize: 9, padding: "2px 8px",
              background: "#4ade8022", border: "1px solid #4ade8066",
              borderRadius: 4, color: "#4ade80",
            }}>🔒 LOCK</div>
          )}
        </div>

        {/* Status */}
        <div style={{
          background: "#080c18", borderRadius: 8, padding: "8px 10px", marginBottom: 10,
          border: `1px solid ${methodInfo ? methodInfo.color + "44" : "#1a2535"}`,
        }}>
          <div style={{ fontSize: 9, color: "#2a3a50", marginBottom: 3 }}>STATUS</div>
          <div style={{
            fontSize: 11, fontWeight: 800,
            color: state.status === "waiting" ? "#818cf8"
              : state.status === "idle" ? "#2a3a50"
              : methodInfo ? methodInfo.color : accent,
          }}>
            {state.status === "waiting" ? "💤 WAITING" : statusLabels[state.status] || state.status.toUpperCase()}
          </div>
        </div>

        {/* Active method badge */}
        {methodInfo && (
          <div style={{
            background: methodInfo.color + "18",
            border: `1px solid ${methodInfo.color}55`,
            borderRadius: 8, padding: "7px 10px",
            marginBottom: 8,
            animation: "pulse 1s ease infinite",
          }}>
            <div style={{ fontSize: 10, color: methodInfo.color, fontWeight: 800 }}>
              {methodInfo.icon} {state.method}()
            </div>
            <div style={{ fontSize: 9, color: methodInfo.color + "88", marginTop: 2 }}>
              {methodInfo.desc}
            </div>
          </div>
        )}

        {/* Item being handled */}
        {state.item && (
          <div style={{
            display: "flex", alignItems: "center", gap: 6,
            background: state.item.color + "15",
            border: `1px solid ${state.item.color}44`,
            borderRadius: 8, padding: "6px 10px",
          }}>
            <div style={{ width: 20, height: 20, borderRadius: 4, background: state.item.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 800, color: "#000" }}>
              {state.item.label}
            </div>
            <div style={{ fontSize: 10, color: state.item.color }}>
              {isProducer ? "crafting..." : "consuming..."}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060810",
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      color: "#e0e6f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "26px 14px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 22 }}>
        <div style={{ fontSize: 9, letterSpacing: 6, color: "#1a2535", marginBottom: 5, textTransform: "uppercase" }}>
          Java Concurrency Pattern
        </div>
        <h1 style={{
          fontSize: "clamp(20px, 4vw, 38px)",
          fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #f43f5e, #fb923c, #facc15)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>
          Producer–Consumer
        </h1>
        <p style={{ color: "#1e3050", fontSize: 11, marginTop: 5 }}>
          wait() · notify() · notifyAll() · sleep() · synchronized
        </p>
      </div>

      {/* Method legend */}
      <div style={{
        display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center",
        marginBottom: 18, width: "100%", maxWidth: 720,
      }}>
        {Object.entries(METHOD_INFO).map(([name, info]) => (
          <div key={name} style={{
            padding: "4px 10px",
            borderRadius: 6,
            background: activeMethod === name ? info.color + "25" : "#0c111e",
            border: `1px solid ${activeMethod === name ? info.color : info.color + "33"}`,
            fontSize: 9, color: activeMethod === name ? info.color : info.color + "88",
            fontWeight: 700, transition: "all 0.3s",
            transform: activeMethod === name ? "scale(1.05)" : "scale(1)",
          }}>
            {info.icon} {name}()
          </div>
        ))}
      </div>

      {/* Stats bar */}
      <div style={{
        display: "flex", gap: 8, marginBottom: 16, width: "100%", maxWidth: 720,
      }}>
        {[
          { label: "Produced", val: stats.produced, color: "#f43f5e" },
          { label: "Consumed", val: stats.consumed, color: "#22d3ee" },
          { label: "P-Waits", val: stats.producerWaits, color: "#818cf8" },
          { label: "C-Waits", val: stats.consumerWaits, color: "#818cf8" },
          { label: "Buffer", val: `${buffer.length}/${BUFFER_MAX}`, color: buffer.length >= BUFFER_MAX ? "#f43f5e" : buffer.length === 0 ? "#818cf8" : "#4ade80" },
        ].map((s) => (
          <div key={s.label} style={{
            flex: 1, background: "#0c111e",
            border: `1px solid ${s.color}22`, borderRadius: 8,
            padding: "6px 8px", textAlign: "center",
          }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: s.color }}>{s.val}</div>
            <div style={{ fontSize: 8, color: "#2a3a50", marginTop: 1 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Main arena */}
      <div style={{ width: "100%", maxWidth: 720, marginBottom: 16 }}>

        {/* Threads row */}
        <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
          <ThreadCard title="PRODUCER" state={producerState} side="producer" />

          {/* Middle: shared buffer */}
          <div style={{
            width: 130, flexShrink: 0,
            background: "#0c111e",
            border: `1px solid ${buffer.length >= BUFFER_MAX ? "#f43f5e55" : buffer.length === 0 ? "#81818f55" : "#4ade8033"}`,
            borderRadius: 16, padding: 12,
            display: "flex", flexDirection: "column", alignItems: "center",
            position: "relative",
          }}>
            <div style={{ fontSize: 9, letterSpacing: 2, color: "#2a3a50", marginBottom: 6, textTransform: "uppercase" }}>
              Shared Buffer
            </div>
            <div style={{
              fontSize: 9, padding: "2px 8px", borderRadius: 4, marginBottom: 8,
              background: buffer.length >= BUFFER_MAX ? "#f43f5e22" : buffer.length === 0 ? "#81818f22" : "#4ade8022",
              color: buffer.length >= BUFFER_MAX ? "#f43f5e" : buffer.length === 0 ? "#818cf8" : "#4ade80",
              border: `1px solid ${buffer.length >= BUFFER_MAX ? "#f43f5e44" : buffer.length === 0 ? "#81818f44" : "#4ade8044"}`,
            }}>
              {buffer.length >= BUFFER_MAX ? "FULL" : buffer.length === 0 ? "EMPTY" : `${buffer.length}/${BUFFER_MAX}`}
            </div>

            {/* Buffer slots */}
            <div style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%" }}>
              {Array.from({ length: BUFFER_MAX }).map((_, i) => {
                const item = buffer[BUFFER_MAX - 1 - i];
                return (
                  <div key={i} style={{
                    height: 24, borderRadius: 6,
                    background: item ? item.color + "22" : "#080c18",
                    border: `1px solid ${item ? item.color + "66" : "#1a2535"}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    transition: "all 0.3s",
                  }}>
                    {item && (
                      <span style={{
                        fontSize: 9, fontWeight: 800, color: item.color,
                        animation: "popIn 0.3s ease",
                      }}>{item.label}</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Callout bubble */}
            {callout && (
              <div style={{
                position: "absolute",
                top: -44,
                left: "50%", transform: "translateX(-50%)",
                background: METHOD_INFO[callout.method]?.color + "ee" || "#fff",
                color: "#000",
                padding: "5px 10px",
                borderRadius: 8,
                fontSize: 9,
                fontWeight: 800,
                whiteSpace: "nowrap",
                zIndex: 10,
                animation: "popIn 0.2s ease",
                boxShadow: `0 4px 20px ${METHOD_INFO[callout.method]?.color}88`,
              }}>
                {METHOD_INFO[callout.method]?.icon} {callout.text}
                <div style={{
                  position: "absolute", bottom: -6, left: "50%", transform: "translateX(-50%)",
                  width: 0, height: 0,
                  borderLeft: "6px solid transparent",
                  borderRight: "6px solid transparent",
                  borderTop: `6px solid ${METHOD_INFO[callout.method]?.color + "ee" || "#fff"}`,
                }} />
              </div>
            )}
          </div>

          <ThreadCard title="CONSUMER" state={consumerState} side="consumer" />
        </div>

        {/* Java code reference */}
        <div style={{
          background: "#0c111e",
          borderRadius: 14,
          border: "1px solid #1a2535",
          padding: 14,
          fontSize: 10,
          lineHeight: 1.9,
          color: "#4a6080",
        }}>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
            {/* Producer code */}
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 9, color: "#f43f5e", fontWeight: 800, marginBottom: 6, letterSpacing: 1 }}>🏭 PRODUCER</div>
              <div>
                <span style={{ color: "#4ade80" }}>synchronized</span>(buffer) {"{"}<br />
                {"  "}<span style={{ color: "#818cf8" }}>while</span>(buffer.isFull())<br />
                {"    "}buffer.<span style={{
                  color: activeMethod === "wait" ? "#818cf8" : "#4a6080",
                  fontWeight: activeMethod === "wait" ? 800 : 400,
                  transition: "all 0.2s"
                }}>wait</span>();<br />
                {"  "}buffer.add(item);<br />
                {"  "}<span style={{ color: "#2a3a50" }}>// Thread.sleep(ms)</span><br />
                {"  "}buffer.<span style={{
                  color: activeMethod === "notify" ? "#facc15" : "#4a6080",
                  fontWeight: activeMethod === "notify" ? 800 : 400,
                  transition: "all 0.2s"
                }}>notify</span>();<br />
                {"}"}
              </div>
            </div>

            {/* Consumer code */}
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 9, color: "#22d3ee", fontWeight: 800, marginBottom: 6, letterSpacing: 1 }}>🛒 CONSUMER</div>
              <div>
                <span style={{ color: "#4ade80" }}>synchronized</span>(buffer) {"{"}<br />
                {"  "}<span style={{ color: "#818cf8" }}>while</span>(buffer.isEmpty())<br />
                {"    "}buffer.<span style={{
                  color: activeMethod === "wait" ? "#818cf8" : "#4a6080",
                  fontWeight: activeMethod === "wait" ? 800 : 400,
                  transition: "all 0.2s"
                }}>wait</span>();<br />
                {"  "}buffer.remove();<br />
                {"  "}<span style={{ color: "#2a3a50" }}>// Thread.sleep(ms)</span><br />
                {"  "}buffer.<span style={{
                  color: activeMethod === "notifyAll" ? "#fb923c" : "#4a6080",
                  fontWeight: activeMethod === "notifyAll" ? 800 : 400,
                  transition: "all 0.2s"
                }}>notifyAll</span>();<br />
                {"}"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: "flex", gap: 10, marginBottom: 14, alignItems: "center" }}>
        <button
          onClick={running ? reset : runSimulation}
          style={{
            padding: "12px 36px",
            borderRadius: 10, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 12, fontWeight: 800,
            letterSpacing: 2, textTransform: "uppercase",
            background: running
              ? "linear-gradient(135deg, #ef4444, #991b1b)"
              : "linear-gradient(135deg, #f43f5e, #fb923c)",
            color: "#fff",
            boxShadow: running ? "0 0 20px #ef444444" : "0 0 24px #f43f5e44",
          }}
        >
          {running ? "⏹ STOP" : "▶ RUN"}
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#0c111e", border: "1px solid #1a2535", borderRadius: 10, padding: "8px 14px" }}>
          <span style={{ fontSize: 10, color: "#2a3a50" }}>SPEED</span>
          {[{ v: 0.1, l: "🐌 0.1x" }, { v: 0.15, l: "🐢 0.15x" }, { v: 0.4, l: "🚶 0.4x" }, { v: 1, l: "🚀 1x" }].map((s) => (
            <button key={s.v} onClick={() => setSpeed(s.v)} style={{
              padding: "4px 10px", borderRadius: 6, border: "none", cursor: "pointer",
              fontFamily: "inherit", fontSize: 10, fontWeight: 700,
              background: speed === s.v ? "#f43f5e22" : "transparent",
              color: speed === s.v ? "#f43f5e" : "#2a3a50",
              border: `1px solid ${speed === s.v ? "#f43f5e44" : "transparent"}`,
            }}>{s.l}</button>
          ))}
        </div>
      </div>

      {/* Log */}
      <div style={{
        width: "100%", maxWidth: 720,
        background: "#0c111e",
        borderRadius: 14, border: "1px solid #1a2535",
        padding: 14, minHeight: 130,
      }}>
        <div style={{ fontSize: 9, letterSpacing: 4, color: "#1a2535", marginBottom: 8, textTransform: "uppercase" }}>
          ▸ Thread Activity Log
        </div>
        {log.length === 0 && (
          <div style={{ color: "#1a2535", fontSize: 11 }}>Press RUN to start simulation...</div>
        )}
        {log.map((entry) => (
          <div key={entry.id} style={{
            fontSize: 11, marginBottom: 4,
            display: "flex", gap: 8, alignItems: "flex-start",
            animation: "fadeIn 0.25s ease",
          }}>
            <span style={{ color: "#1a2535", flexShrink: 0 }}>›</span>
            <span style={{ color: entry.method ? METHOD_INFO[entry.method]?.color : logColors[entry.type] }}>
              {entry.method && <span style={{ fontWeight: 800 }}>[{entry.method}()] </span>}
              {entry.msg}
            </span>
          </div>
        ))}
      </div>

      {/* Method reference cards */}
      <div style={{
        width: "100%", maxWidth: 720,
        display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
        gap: 8, marginTop: 14,
      }}>
        {Object.entries(METHOD_INFO).map(([name, info]) => (
          <div key={name} style={{
            background: "#0c111e",
            border: `1px solid ${info.color}22`,
            borderRadius: 10, padding: "10px 12px",
          }}>
            <div style={{ fontSize: 11, color: info.color, fontWeight: 800, marginBottom: 4 }}>
              {info.icon} {name}()
            </div>
            <div style={{ fontSize: 9, color: "#2a3a50", lineHeight: 1.6 }}>{info.desc}</div>
          </div>
        ))}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn  { from { opacity:0; transform:translateX(-6px); } to { opacity:1; transform:translateX(0); } }
        @keyframes popIn   { from { opacity:0; transform:scale(0.7); } to { opacity:1; transform:scale(1); } }
        @keyframes pulse   { 0%,100% { opacity:1; } 50% { opacity:0.6; } }
      `}</style>
    </div>
  );
}
