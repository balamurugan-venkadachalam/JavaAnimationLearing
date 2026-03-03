import { useState, useEffect, useRef } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const POOL_TYPES = [
  { id: "fixed", label: "newFixedThreadPool(3)", color: "#00d4ff", desc: "Fixed number of threads, shared queue" },
  { id: "cached", label: "newCachedThreadPool()", color: "#f7b731", desc: "Grows on demand, reuses idle threads" },
  { id: "single", label: "newSingleThreadExecutor()", color: "#fc5c7d", desc: "One thread, sequential execution" },
  { id: "scheduled", label: "newScheduledThreadPool(2)", color: "#06d6a0", desc: "Delayed / periodic tasks" },
];

const TASK_COLORS = ["#00d4ff", "#f7b731", "#fc5c7d", "#06d6a0", "#a78bfa", "#fb923c", "#34d399", "#f472b6"];

let taskIdCounter = 0;
function makeTask(label, delay = 0) {
  return { id: taskIdCounter++, label, progress: 0, state: "queued", delay, color: TASK_COLORS[taskIdCounter % TASK_COLORS.length] };
}

export default function ExecutorServiceDiagram() {
  const [poolType, setPoolType] = useState("fixed");
  const [running, setRunning] = useState(false);
  const [threads, setThreads] = useState([]);
  const [queue, setQueue] = useState([]);
  const [completed, setCompleted] = useState([]);
  const [log, setLog] = useState([]);
  const [stats, setStats] = useState({ submitted: 0, running: 0, done: 0, rejected: 0 });
  const [shutdownState, setShutdownState] = useState(null); // null | "shutting" | "terminated"
  const [futureResults, setFutureResults] = useState([]);
  const stopRef = useRef(false);

  const addLog = (msg, type = "info") =>
    setLog((l) => [...l.slice(-8), { msg, type, id: Date.now() + Math.random() }]);

  const reset = () => {
    stopRef.current = true;
    setRunning(false);
    setThreads([]);
    setQueue([]);
    setCompleted([]);
    setLog([]);
    setStats({ submitted: 0, running: 0, done: 0, rejected: 0 });
    setShutdownState(null);
    setFutureResults([]);
    taskIdCounter = 0;
  };

  // Initialize thread slots based on pool type
  const initThreads = (type) => {
    const count = type === "fixed" ? 3 : type === "cached" ? 2 : type === "single" ? 1 : 2;
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      name: `T-${i + 1}`,
      state: "idle",
      task: null,
      progress: 0,
    }));
  };

  const runFixed = async () => {
    const initialThreads = initThreads("fixed");
    setThreads(initialThreads);
    addLog("FixedThreadPool(3) created — 3 worker threads ready", "success");
    await sleep(600);

    // Submit 7 tasks
    const tasks = Array.from({ length: 7 }, (_, i) => makeTask(`Task-${i + 1}`));
    addLog("Submitting 7 tasks to executor...", "info");
    await sleep(400);

    for (let t of tasks) {
      if (stopRef.current) return;
      setQueue((q) => [...q, t]);
      setStats((s) => ({ ...s, submitted: s.submitted + 1 }));
      addLog(`Submitted ${t.label}`, "info");
      await sleep(200);
    }

    await sleep(300);

    // Process tasks: 3 at a time
    let taskList = [...tasks];
    let doneCount = 0;

    while (taskList.length > 0 && !stopRef.current) {
      // Assign up to 3 tasks to threads
      const batch = taskList.splice(0, 3);

      // Move from queue to threads
      for (let i = 0; i < batch.length; i++) {
        const task = batch[i];
        setQueue((q) => q.filter((x) => x.id !== task.id));
        setThreads((ts) => ts.map((t) => t.id === i ? { ...t, state: "running", task, progress: 0 } : t));
        setStats((s) => ({ ...s, running: s.running + 1 }));
        addLog(`Thread T-${i + 1} picked up ${task.label}`, "success");
        await sleep(150);
      }

      // Animate progress
      for (let p = 0; p <= 100; p += 8) {
        if (stopRef.current) return;
        setThreads((ts) => ts.map((t) =>
          batch.find((b) => b.id === t.task?.id) ? { ...t, progress: p } : t
        ));
        await sleep(60);
      }

      // Complete batch
      for (let i = 0; i < batch.length; i++) {
        const task = batch[i];
        doneCount++;
        setThreads((ts) => ts.map((t) => t.id === i ? { ...t, state: "idle", task: null, progress: 0 } : t));
        setCompleted((c) => [...c, { ...task, state: "done" }]);
        setStats((s) => ({ ...s, running: Math.max(0, s.running - 1), done: s.done + 1 }));
        addLog(`${task.label} completed ✓`, "success");
        await sleep(100);
      }
    }

    // Shutdown
    addLog("executor.shutdown() called — graceful shutdown", "info");
    setShutdownState("shutting");
    await sleep(600);
    setThreads((ts) => ts.map((t) => ({ ...t, state: "terminated" })));
    setShutdownState("terminated");
    addLog("✅ All tasks done. Executor TERMINATED.", "success");
  };

  const runCached = async () => {
    setThreads(initThreads("cached"));
    addLog("CachedThreadPool created — starts with 2 threads", "success");
    await sleep(600);

    const tasks = Array.from({ length: 6 }, (_, i) => makeTask(`Task-${i + 1}`));
    addLog("Submitting 6 tasks rapidly...", "info");

    for (let t of tasks) {
      if (stopRef.current) return;
      setQueue((q) => [...q, t]);
      setStats((s) => ({ ...s, submitted: s.submitted + 1 }));
      await sleep(180);
    }

    await sleep(300);

    // Spawn extra thread dynamically on task 3
    addLog("High load detected — spawning new thread T-3!", "warning");
    setThreads((ts) => [...ts, { id: 2, name: "T-3", state: "idle", task: null, progress: 0 }]);
    await sleep(400);

    let taskList = [...tasks];
    let slot = 0;

    while (taskList.length > 0 && !stopRef.current) {
      const task = taskList.shift();
      const threadId = slot % 3;
      slot++;

      setQueue((q) => q.filter((x) => x.id !== task.id));
      setThreads((ts) => ts.map((t) => t.id === threadId ? { ...t, state: "running", task, progress: 0 } : t));
      setStats((s) => ({ ...s, running: s.running + 1 }));
      addLog(`Thread T-${threadId + 1} running ${task.label}`, "success");

      // Progress
      for (let p = 0; p <= 100; p += 12) {
        if (stopRef.current) return;
        setThreads((ts) => ts.map((t) => t.id === threadId ? { ...t, progress: p } : t));
        await sleep(50);
      }

      setThreads((ts) => ts.map((t) => t.id === threadId ? { ...t, state: "idle", task: null, progress: 0 } : t));
      setCompleted((c) => [...c, { ...task, state: "done" }]);
      setStats((s) => ({ ...s, running: Math.max(0, s.running - 1), done: s.done + 1 }));
      addLog(`${task.label} done ✓`, "success");
      await sleep(100);
    }

    addLog("Idle threads will be terminated after 60s keepAlive", "info");
    setThreads((ts) => ts.map((t) => ({ ...t, state: "idle" })));
    await sleep(500);
    addLog("✅ CachedThreadPool — dynamic scaling demonstrated!", "success");
    setShutdownState("terminated");
  };

  const runSingle = async () => {
    setThreads([{ id: 0, name: "T-1", state: "idle", task: null, progress: 0 }]);
    addLog("SingleThreadExecutor — 1 thread, sequential order guaranteed", "success");
    await sleep(600);

    const tasks = Array.from({ length: 5 }, (_, i) => makeTask(`Task-${i + 1}`));
    for (let t of tasks) {
      setQueue((q) => [...q, t]);
      setStats((s) => ({ ...s, submitted: s.submitted + 1 }));
      await sleep(200);
    }

    addLog("Tasks execute ONE BY ONE in submission order", "info");
    await sleep(400);

    for (let task of tasks) {
      if (stopRef.current) return;
      setQueue((q) => q.filter((x) => x.id !== task.id));
      setThreads((ts) => [{ ...ts[0], state: "running", task, progress: 0 }]);
      setStats((s) => ({ ...s, running: 1 }));
      addLog(`Executing ${task.label} (strictly sequential)`, "success");

      for (let p = 0; p <= 100; p += 10) {
        if (stopRef.current) return;
        setThreads((ts) => [{ ...ts[0], progress: p }]);
        await sleep(70);
      }

      setThreads((ts) => [{ ...ts[0], state: "idle", task: null, progress: 0 }]);
      setCompleted((c) => [...c, { ...task, state: "done" }]);
      setStats((s) => ({ ...s, running: 0, done: s.done + 1 }));
      addLog(`${task.label} done ✓ — order preserved`, "success");
      await sleep(200);
    }

    setShutdownState("terminated");
    addLog("✅ All 5 tasks done in exact order. TERMINATED.", "success");
  };

  const runScheduled = async () => {
    setThreads(initThreads("scheduled"));
    addLog("ScheduledThreadPool(2) — supports delay & periodic tasks", "success");
    await sleep(600);

    const delayed = makeTask("Delayed-1 (2s)");
    const periodic = makeTask("Periodic (every 1s)");
    const instant = makeTask("Instant-1");

    setStats((s) => ({ ...s, submitted: 3 }));

    // Submit instant
    setQueue((q) => [...q, instant]);
    addLog(`schedule(Instant-1, delay=0)`, "info");
    await sleep(300);

    setQueue((q) => [...q, delayed]);
    addLog(`schedule(Delayed-1, delay=2s) ⏱`, "info");
    await sleep(300);

    setQueue((q) => [...q, periodic]);
    addLog(`scheduleAtFixedRate(Periodic, period=1s) 🔄`, "info");
    await sleep(500);

    // Run instant
    setQueue((q) => q.filter((x) => x.id !== instant.id));
    setThreads((ts) => ts.map((t) => t.id === 0 ? { ...t, state: "running", task: instant, progress: 0 } : t));
    setStats((s) => ({ ...s, running: 1 }));
    addLog("T-1 running Instant-1 immediately", "success");

    for (let p = 0; p <= 100; p += 15) {
      if (stopRef.current) return;
      setThreads((ts) => ts.map((t) => t.id === 0 ? { ...t, progress: p } : t));
      await sleep(60);
    }
    setThreads((ts) => ts.map((t) => t.id === 0 ? { ...t, state: "idle", task: null, progress: 0 } : t));
    setCompleted((c) => [...c, { ...instant, state: "done" }]);
    setStats((s) => ({ ...s, running: 0, done: 1 }));
    addLog("Instant-1 done ✓", "success");
    await sleep(400);

    // Delayed task fires after "delay"
    addLog("⏱ Waiting for Delayed-1 trigger (2s delay)...", "warning");
    for (let i = 3; i >= 1; i--) {
      if (stopRef.current) return;
      addLog(`Delay countdown: ${i}...`, "warning");
      await sleep(500);
    }

    setQueue((q) => q.filter((x) => x.id !== delayed.id));
    setThreads((ts) => ts.map((t) => t.id === 0 ? { ...t, state: "running", task: delayed, progress: 0 } : t));
    setStats((s) => ({ ...s, running: 1 }));
    addLog("🚀 Delayed-1 triggered! T-1 executing...", "success");

    for (let p = 0; p <= 100; p += 12) {
      if (stopRef.current) return;
      setThreads((ts) => ts.map((t) => t.id === 0 ? { ...t, progress: p } : t));
      await sleep(55);
    }
    setThreads((ts) => ts.map((t) => t.id === 0 ? { ...t, state: "idle", task: null, progress: 0 } : t));
    setCompleted((c) => [...c, { ...delayed, state: "done" }]);
    setStats((s) => ({ ...s, running: 0, done: 2 }));
    addLog("Delayed-1 done ✓", "success");
    await sleep(300);

    // Periodic task runs 3 times
    for (let run = 1; run <= 3; run++) {
      if (stopRef.current) return;
      const periodicRun = { ...periodic, label: `Periodic #${run}`, id: taskIdCounter++ };
      setQueue((q) => q.filter((x) => x.id !== periodic.id));
      setThreads((ts) => ts.map((t) => t.id === 1 ? { ...t, state: "running", task: periodicRun, progress: 0 } : t));
      setStats((s) => ({ ...s, running: 1 }));
      addLog(`🔄 Periodic run #${run} (T-2)`, "success");

      for (let p = 0; p <= 100; p += 20) {
        if (stopRef.current) return;
        setThreads((ts) => ts.map((t) => t.id === 1 ? { ...t, progress: p } : t));
        await sleep(60);
      }
      setThreads((ts) => ts.map((t) => t.id === 1 ? { ...t, state: "idle", task: null, progress: 0 } : t));
      setCompleted((c) => [...c, { ...periodicRun, state: "done" }]);
      setStats((s) => ({ ...s, running: 0, done: s.done + 1 }));
      addLog(`Periodic #${run} done — next in 1s`, run < 3 ? "info" : "success");
      await sleep(400);
    }

    setShutdownState("terminated");
    addLog("✅ ScheduledThreadPool demo complete. TERMINATED.", "success");
  };

  const runSimulation = async () => {
    stopRef.current = false;
    setRunning(true);
    setThreads([]);
    setQueue([]);
    setCompleted([]);
    setLog([]);
    setStats({ submitted: 0, running: 0, done: 0, rejected: 0 });
    setShutdownState(null);
    setFutureResults([]);
    taskIdCounter = 0;

    if (poolType === "fixed") await runFixed();
    else if (poolType === "cached") await runCached();
    else if (poolType === "single") await runSingle();
    else await runScheduled();

    setRunning(false);
  };

  useEffect(() => () => { stopRef.current = true; }, []);

  const logColors = { info: "#a0c4ff", warning: "#ffd166", error: "#ef476f", success: "#06d6a0" };
  const threadStateColor = { idle: "#2a3a50", running: "#00d4ff", terminated: "#4a6080" };
  const activePool = POOL_TYPES.find((p) => p.id === poolType);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#060810",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e0e6f0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "28px 14px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{ fontSize: 10, letterSpacing: 6, color: "#1a2535", marginBottom: 5, textTransform: "uppercase" }}>
          Java Concurrency · Thread Pools
        </div>
        <h1 style={{
          fontSize: "clamp(22px, 4.5vw, 42px)",
          fontWeight: 800,
          margin: 0,
          background: "linear-gradient(135deg, #06d6a0, #00d4ff, #a78bfa)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          letterSpacing: -1,
        }}>
          ExecutorService
        </h1>
        <p style={{ color: "#1e3050", fontSize: 11, marginTop: 5 }}>
          Thread Pool · Task Queue · Lifecycle Management
        </p>
      </div>

      {/* Pool Type Selector */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(2, 1fr)",
        gap: 8,
        marginBottom: 20,
        width: "100%",
        maxWidth: 720,
      }}>
        {POOL_TYPES.map((p) => (
          <button key={p.id} onClick={() => { reset(); setPoolType(p.id); }} style={{
            padding: "10px 14px",
            borderRadius: 10,
            border: `1px solid ${poolType === p.id ? p.color + "88" : "#1a2535"}`,
            cursor: "pointer",
            fontFamily: "inherit",
            fontSize: 10,
            fontWeight: 700,
            textAlign: "left",
            transition: "all 0.25s",
            background: poolType === p.id ? p.color + "15" : "#0b0f1e",
            color: poolType === p.id ? p.color : "#4a6080",
          }}>
            <div style={{ marginBottom: 2, letterSpacing: 0.5 }}>{poolType === p.id ? "▶ " : ""}{p.label}</div>
            <div style={{ fontSize: 9, color: poolType === p.id ? p.color + "99" : "#2a3a50", fontWeight: 400 }}>{p.desc}</div>
          </button>
        ))}
      </div>

      {/* Main Diagram */}
      <div style={{
        width: "100%",
        maxWidth: 720,
        background: "#0a0d1a",
        borderRadius: 20,
        border: `1px solid ${activePool.color}22`,
        padding: "18px 18px 12px",
        marginBottom: 16,
      }}>

        {/* Top stats bar */}
        <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
          {[
            { label: "Submitted", val: stats.submitted, color: "#a0c4ff" },
            { label: "Running", val: stats.running, color: "#00d4ff" },
            { label: "Completed", val: stats.done, color: "#06d6a0" },
            { label: "Rejected", val: stats.rejected, color: "#ef476f" },
          ].map((s) => (
            <div key={s.label} style={{
              flex: 1,
              minWidth: 70,
              background: "#0d1321",
              border: `1px solid ${s.color}22`,
              borderRadius: 8,
              padding: "7px 10px",
              textAlign: "center",
            }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: s.color }}>{s.val}</div>
              <div style={{ fontSize: 9, color: "#2a3a50", marginTop: 2 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Architecture diagram: Queue → ThreadPool → Completed */}
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>

          {/* Task Queue */}
          <div style={{
            width: 120,
            flexShrink: 0,
            background: "#080c18",
            border: "1px solid #1a2535",
            borderRadius: 12,
            padding: 10,
            minHeight: 200,
          }}>
            <div style={{ fontSize: 9, letterSpacing: 3, color: "#2a3a50", marginBottom: 8, textTransform: "uppercase" }}>Task Queue</div>
            {queue.length === 0 && !running && (
              <div style={{ fontSize: 10, color: "#1a2535", textAlign: "center", marginTop: 20 }}>empty</div>
            )}
            {queue.map((task, i) => (
              <div key={task.id} style={{
                background: task.color + "18",
                border: `1px solid ${task.color}44`,
                borderRadius: 6,
                padding: "5px 8px",
                marginBottom: 5,
                fontSize: 10,
                color: task.color,
                animation: "slideIn 0.3s ease",
              }}>
                <div style={{ fontWeight: 700 }}>{task.label}</div>
                <div style={{ fontSize: 8, color: task.color + "77", marginTop: 2 }}>⏳ queued</div>
              </div>
            ))}
          </div>

          {/* Arrow */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: 80 }}>
            <div style={{ fontSize: 18, color: activePool.color + "88" }}>→</div>
          </div>

          {/* Thread Pool */}
          <div style={{
            flex: 1,
            background: "#080c18",
            border: `1px solid ${shutdownState === "terminated" ? "#ef476f44" : activePool.color + "33"}`,
            borderRadius: 12,
            padding: 10,
            minHeight: 200,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 9, letterSpacing: 3, color: "#2a3a50", textTransform: "uppercase" }}>Thread Pool</div>
              {shutdownState && (
                <div style={{
                  fontSize: 9,
                  padding: "2px 8px",
                  borderRadius: 4,
                  background: shutdownState === "terminated" ? "#ef476f22" : "#ffd16622",
                  color: shutdownState === "terminated" ? "#ef476f" : "#ffd166",
                  border: `1px solid ${shutdownState === "terminated" ? "#ef476f44" : "#ffd16644"}`,
                }}>
                  {shutdownState === "shutting" ? "SHUTTING DOWN..." : "TERMINATED"}
                </div>
              )}
            </div>

            {threads.length === 0 && (
              <div style={{ fontSize: 10, color: "#1a2535", textAlign: "center", marginTop: 30 }}>
                Select a pool type and run
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {threads.map((t) => (
                <div key={t.id} style={{
                  background: "#0d1321",
                  border: `1px solid ${t.state === "running" ? activePool.color + "88" : t.state === "terminated" ? "#ef476f33" : "#1a2535"}`,
                  borderRadius: 10,
                  padding: "8px 10px",
                  transition: "border-color 0.3s",
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: t.state === "running" ? 6 : 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {/* Thread icon */}
                      <div style={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        background: t.state === "running" ? activePool.color + "22" : "#0a1020",
                        border: `1.5px solid ${t.state === "running" ? activePool.color : t.state === "terminated" ? "#ef476f" : "#1a2535"}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 10,
                        fontWeight: 800,
                        color: t.state === "running" ? activePool.color : t.state === "terminated" ? "#ef476f66" : "#2a3a50",
                        flexShrink: 0,
                      }}>
                        {t.name}
                      </div>
                      <div>
                        <div style={{ fontSize: 10, color: threadStateColor[t.state] || "#2a3a50", fontWeight: 700 }}>
                          {t.state === "running" ? t.task?.label || "running" : t.state.toUpperCase()}
                        </div>
                        {t.task && (
                          <div style={{ fontSize: 9, color: "#2a4060", marginTop: 1 }}>
                            {t.state === "running" ? "executing..." : ""}
                          </div>
                        )}
                      </div>
                    </div>
                    {t.state === "running" && (
                      <div style={{ fontSize: 9, color: activePool.color + "99" }}>{t.progress}%</div>
                    )}
                  </div>

                  {/* Progress bar */}
                  {t.state === "running" && (
                    <div style={{
                      height: 4,
                      background: "#0a1020",
                      borderRadius: 2,
                      overflow: "hidden",
                    }}>
                      <div style={{
                        height: "100%",
                        width: `${t.progress}%`,
                        background: `linear-gradient(90deg, ${activePool.color}, ${activePool.color}88)`,
                        borderRadius: 2,
                        transition: "width 0.1s",
                        boxShadow: `0 0 6px ${activePool.color}66`,
                      }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Arrow */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: 80 }}>
            <div style={{ fontSize: 18, color: "#06d6a055" }}>→</div>
          </div>

          {/* Completed */}
          <div style={{
            width: 110,
            flexShrink: 0,
            background: "#080c18",
            border: "1px solid #06d6a022",
            borderRadius: 12,
            padding: 10,
            minHeight: 200,
            maxHeight: 280,
            overflowY: "auto",
          }}>
            <div style={{ fontSize: 9, letterSpacing: 3, color: "#2a3a50", marginBottom: 8, textTransform: "uppercase" }}>Done</div>
            {completed.length === 0 && (
              <div style={{ fontSize: 10, color: "#1a2535", textAlign: "center", marginTop: 20 }}>waiting...</div>
            )}
            {completed.map((task) => (
              <div key={task.id} style={{
                background: "#06d6a011",
                border: "1px solid #06d6a033",
                borderRadius: 6,
                padding: "5px 8px",
                marginBottom: 5,
                fontSize: 10,
                color: "#06d6a0",
                animation: "popIn 0.3s ease",
              }}>
                <div style={{ fontWeight: 700 }}>{task.label}</div>
                <div style={{ fontSize: 8, color: "#06d6a055", marginTop: 1 }}>✓ done</div>
              </div>
            ))}
          </div>
        </div>

        {/* Code snippet */}
        <div style={{
          marginTop: 14,
          background: "#060810",
          borderRadius: 8,
          padding: "10px 14px",
          border: `1px solid ${activePool.color}18`,
          fontSize: 10,
          color: activePool.color + "cc",
          lineHeight: 1.8,
        }}>
          {poolType === "fixed" && <>ExecutorService ex = Executors.<span style={{ color: "#06d6a0" }}>newFixedThreadPool</span>(3);<br />ex.submit(() {"=> "}doWork());<br />ex.shutdown();</>}
          {poolType === "cached" && <>ExecutorService ex = Executors.<span style={{ color: "#f7b731" }}>newCachedThreadPool</span>();<br />ex.submit(task); <span style={{ color: "#2a4060" }}>// auto-scales threads</span><br />ex.shutdown();</>}
          {poolType === "single" && <>ExecutorService ex = Executors.<span style={{ color: "#fc5c7d" }}>newSingleThreadExecutor</span>();<br />ex.submit(task); <span style={{ color: "#2a4060" }}>// sequential, ordered</span><br />ex.shutdown();</>}
          {poolType === "scheduled" && <>ScheduledExecutorService ex = Executors.<span style={{ color: "#06d6a0" }}>newScheduledThreadPool</span>(2);<br />ex.schedule(task, 2, TimeUnit.SECONDS);<br />ex.scheduleAtFixedRate(task, 0, 1, SECONDS);</>}
        </div>
      </div>

      {/* Run Button */}
      <button
        onClick={running ? reset : runSimulation}
        style={{
          padding: "13px 42px",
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
            : `linear-gradient(135deg, ${activePool.color}, #a78bfa)`,
          color: "#fff",
          boxShadow: running ? "0 0 20px #ef476f44" : `0 0 24px ${activePool.color}44`,
          transition: "all 0.3s",
          marginBottom: 16,
        }}
      >
        {running ? "⏹ STOP" : "▶ RUN SIMULATION"}
      </button>

      {/* Log */}
      <div style={{
        width: "100%",
        maxWidth: 720,
        background: "#0a0d1a",
        borderRadius: 16,
        border: "1px solid #1a2535",
        padding: 14,
        minHeight: 140,
      }}>
        <div style={{ fontSize: 9, letterSpacing: 4, color: "#1a2535", marginBottom: 10, textTransform: "uppercase" }}>
          ▸ Execution Log
        </div>
        {log.length === 0 && (
          <div style={{ color: "#1a2535", fontSize: 11 }}>Select a pool type and press RUN...</div>
        )}
        {log.map((entry) => (
          <div key={entry.id} style={{
            fontSize: 11,
            color: logColors[entry.type],
            marginBottom: 4,
            display: "flex",
            gap: 8,
            animation: "fadeIn 0.3s ease",
          }}>
            <span style={{ color: "#1a2535" }}>›</span>
            {entry.msg}
          </div>
        ))}
      </div>

      {/* Pool comparison cards */}
      <div style={{
        width: "100%",
        maxWidth: 720,
        display: "grid",
        gridTemplateColumns: "repeat(2, 1fr)",
        gap: 10,
        marginTop: 16,
      }}>
        {POOL_TYPES.map((p) => (
          <div key={p.id} style={{
            background: "#0a0d1a",
            border: `1px solid ${p.color}22`,
            borderRadius: 10,
            padding: "10px 14px",
          }}>
            <div style={{ fontSize: 10, color: p.color, fontWeight: 700, marginBottom: 4 }}>{p.label}</div>
            <div style={{ fontSize: 9, color: "#2a3a50", lineHeight: 1.6 }}>{p.desc}</div>
          </div>
        ))}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        @keyframes fadeIn { from { opacity:0; transform:translateX(-8px); } to { opacity:1; transform:translateX(0); } }
        @keyframes slideIn { from { opacity:0; transform:translateY(-6px); } to { opacity:1; transform:translateY(0); } }
        @keyframes popIn { from { opacity:0; transform:scale(0.8); } to { opacity:1; transform:scale(1); } }
      `}</style>
    </div>
  );
}
