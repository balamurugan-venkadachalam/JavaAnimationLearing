import { useState, Suspense, lazy } from "react";
import DocViewer from "./DocViewer";
import { DOCS } from "./docs";

// ── Lazy-load each animation (separate file, only loaded on demand) ──────────
const VolatileDiagram       = lazy(() => import("./animations/volatile-diagram"));
const SynchronizedDiagram   = lazy(() => import("./animations/synchronized-diagram"));
const AtomicIntegerDiagram  = lazy(() => import("./animations/atomic-integer-diagram"));
const ProducerConsumer      = lazy(() => import("./animations/producer-consumer"));
const ExecutorService       = lazy(() => import("./animations/executor-service-diagram"));
const HashMapAnimation      = lazy(() => import("./animations/hashmap-animation"));
const ConcurrentHashMap     = lazy(() => import("./animations/concurrent-hashmap"));
const JavaCollections       = lazy(() => import("./animations/java-collections"));
const StreamAnimation       = lazy(() => import("./animations/java-streams"));
const Java21Features        = lazy(() => import("./animations/java21-features"));
const OOPPillars            = lazy(() => import("./animations/oop-pillars"));
const OverloadVsOverride    = lazy(() => import("./animations/overload-vs-override"));

// ── Menu definition ──────────────────────────────────────────────────────────
const MENU = [
  {
    group: "🧵 Concurrency",
    color: "#00f5a0",
    items: [
      { id: "volatile",        label: "volatile",              icon: "⚡", color: "#00f5a0", Component: VolatileDiagram,      docKey: "volatile"       },
      { id: "synchronized",    label: "synchronized",          icon: "🔒", color: "#f43f5e", Component: SynchronizedDiagram,  docKey: "synchronized"   },
      { id: "atomic",          label: "AtomicInteger & CAS",   icon: "⚛️", color: "#22d3ee", Component: AtomicIntegerDiagram, docKey: "atomic"         },
      { id: "producerConsumer",label: "Producer-Consumer",     icon: "🔄", color: "#a78bfa", Component: ProducerConsumer,     docKey: "producerConsumer"},
      { id: "executorService", label: "ExecutorService",       icon: "🏊", color: "#4ade80", Component: ExecutorService,      docKey: "executorService"},
    ]
  },
  {
    group: "🗂️ Collections",
    color: "#facc15",
    items: [
      { id: "collections",        label: "Collections Framework", icon: "📚", color: "#a78bfa", Component: JavaCollections,      docKey: "collections"       },
      { id: "hashMap",            label: "HashMap Internals",     icon: "🗂️", color: "#facc15", Component: HashMapAnimation,     docKey: "hashMap"           },
      { id: "concurrentHashMap",  label: "ConcurrentHashMap",     icon: "🔐", color: "#22d3ee", Component: ConcurrentHashMap,    docKey: "concurrentHashMap" },
    ]
  },
  {
    group: "🌊 Streams & Modern",
    color: "#22d3ee",
    items: [
      { id: "streams", label: "Stream API",         icon: "🌊", color: "#22d3ee", Component: StreamAnimation, docKey: "streams" },
      { id: "java21",  label: "Java 21 Features",   icon: "☕", color: "#4ade80", Component: Java21Features,  docKey: "java21"  },
    ]
  },
  {
    group: "🏛️ OOP",
    color: "#f43f5e",
    items: [
      { id: "oopPillars",      label: "4 Pillars of OOP",        icon: "🏛️", color: "#f43f5e", Component: OOPPillars,       docKey: "oopPillars"     },
      { id: "overloadOverride",label: "Overloading vs Overriding",icon: "⚖️", color: "#818cf8", Component: OverloadVsOverride,docKey: "overloadOverride"},
    ]
  },
];

// Flat list for easy lookup
const ALL_ITEMS = MENU.flatMap(g => g.items);

// ── Loading spinner ──────────────────────────────────────────────────────────
function Spinner({ color }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 300, gap: 16 }}>
      <div style={{
        width: 40, height: 40, borderRadius: "50%",
        border: `3px solid ${color}33`,
        borderTop: `3px solid ${color}`,
        animation: "spin 0.7s linear infinite",
      }} />
      <div style={{ fontSize: 11, color: color + "88", letterSpacing: 2 }}>LOADING...</div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ── Home screen ──────────────────────────────────────────────────────────────
function HomeScreen({ onSelect }) {
  return (
    <div style={{ maxWidth: 860, margin: "0 auto", padding: "0 0 60px" }}>
      {/* Hero */}
      <div style={{ textAlign: "center", padding: "40px 20px 36px" }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          background: "#0c111e", border: "1px solid #1a2535",
          borderRadius: 20, padding: "5px 16px", marginBottom: 16,
        }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#4ade80", boxShadow: "0 0 6px #4ade80" }} />
          <span style={{ fontSize: 9, color: "#4ade80", fontWeight: 800, letterSpacing: 2 }}>12 INTERACTIVE ANIMATIONS</span>
        </div>
        <h1 style={{
          fontSize: "clamp(26px,5vw,48px)", fontWeight: 800, margin: "0 0 12px",
          background: "linear-gradient(135deg, #22d3ee 0%, #a78bfa 40%, #f43f5e 70%, #facc15 100%)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          letterSpacing: -1,
        }}>Java Concepts</h1>
        <p style={{ color: "#2a4060", fontSize: 12, lineHeight: 1.7, maxWidth: 500, margin: "0 auto" }}>
          Interactive animations + documentation for every topic.<br/>
          Click any card to open its animation — then view the doc below.
        </p>
      </div>

      {/* Cards by group */}
      {MENU.map((group) => (
        <div key={group.group} style={{ marginBottom: 28 }}>
          <div style={{
            fontSize: 10, fontWeight: 800, color: group.color,
            letterSpacing: 3, textTransform: "uppercase",
            marginBottom: 10, paddingLeft: 4,
            display: "flex", alignItems: "center", gap: 8,
          }}>
            <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${group.color}55, transparent)` }} />
            {group.group}
            <div style={{ flex: 1, height: 1, background: `linear-gradient(270deg, ${group.color}55, transparent)` }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 8 }}>
            {group.items.map(item => (
              <button
                key={item.id}
                onClick={() => onSelect(item.id)}
                style={{
                  background: "#080c18",
                  border: `1px solid ${item.color}22`,
                  borderRadius: 12,
                  padding: "14px 16px",
                  cursor: "pointer",
                  textAlign: "left",
                  fontFamily: "'JetBrains Mono', monospace",
                  transition: "all 0.2s",
                  display: "flex", alignItems: "center", gap: 10,
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = item.color + "12";
                  e.currentTarget.style.borderColor = item.color + "55";
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow = `0 8px 24px ${item.color}18`;
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = "#080c18";
                  e.currentTarget.style.borderColor = item.color + "22";
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                <span style={{ fontSize: 22, flexShrink: 0 }}>{item.icon}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#4a6080", lineHeight: 1.3 }}>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Tab bar for Animation / Docs ─────────────────────────────────────────────
function TabBar({ activeTab, setActiveTab, color }) {
  return (
    <div style={{
      display: "flex", gap: 4,
      background: "#080c18", borderRadius: 10, padding: 4,
      border: "1px solid #1a2535",
      width: "fit-content",
    }}>
      {[
        { v: "animation", l: "▶ Animation" },
        { v: "docs",      l: "📄 Documentation" },
      ].map(({ v, l }) => (
        <button
          key={v}
          onClick={() => setActiveTab(v)}
          style={{
            padding: "8px 18px", borderRadius: 7, border: "none",
            cursor: "pointer", fontFamily: "inherit", fontSize: 11, fontWeight: 700,
            background: activeTab === v ? color + "22" : "transparent",
            color: activeTab === v ? color : "#2a3a50",
            border: `1px solid ${activeTab === v ? color + "44" : "transparent"}`,
            transition: "all 0.2s",
          }}
        >{l}</button>
      ))}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [activeId, setActiveId]   = useState(null); // null = home
  const [sidebarOpen, setSidebar] = useState(true);
  const [tab, setTab]             = useState("animation");

  const activeItem = ALL_ITEMS.find(i => i.id === activeId);

  const selectItem = (id) => {
    setActiveId(id);
    setTab("animation");
  };

  return (
    <div style={{
      display: "flex", minHeight: "100vh",
      background: "#02030a",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
    }}>

      {/* ── SIDEBAR ─────────────────────────────────────────────────────── */}
      <div style={{
        width: sidebarOpen ? 240 : 0,
        minWidth: sidebarOpen ? 240 : 0,
        background: "#05070f",
        borderRight: "1px solid #1a2535",
        overflow: "hidden",
        transition: "all 0.3s ease",
        display: "flex", flexDirection: "column",
        flexShrink: 0,
      }}>
        {/* Sidebar header */}
        <div style={{ padding: "16px 14px 10px", borderBottom: "1px solid #1a2535" }}>
          <div style={{
            fontSize: 11, fontWeight: 800, letterSpacing: -0.5,
            background: "linear-gradient(135deg, #22d3ee, #a78bfa)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>☕ Java Animations</div>
          <div style={{ fontSize: 8, color: "#1a2535", marginTop: 2 }}>12 topics · Animation + Docs</div>
        </div>

        {/* Home button */}
        <button
          onClick={() => { setActiveId(null); setTab("animation"); }}
          style={{
            margin: "8px 8px 4px",
            padding: "8px 10px",
            borderRadius: 8, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 10, fontWeight: 700,
            background: !activeId ? "#22d3ee18" : "transparent",
            color: !activeId ? "#22d3ee" : "#2a3a50",
            border: `1px solid ${!activeId ? "#22d3ee44" : "transparent"}`,
            textAlign: "left", transition: "all 0.2s",
          }}
        >🏠 Home</button>

        {/* Grouped nav */}
        <div style={{ overflowY: "auto", flex: 1, padding: "4px 8px 20px" }}>
          {MENU.map((group) => (
            <div key={group.group} style={{ marginBottom: 12 }}>
              <div style={{
                fontSize: 8, color: group.color + "88", fontWeight: 800,
                letterSpacing: 2, textTransform: "uppercase",
                padding: "8px 4px 4px", whiteSpace: "nowrap",
              }}>{group.group}</div>
              {group.items.map(item => (
                <button
                  key={item.id}
                  onClick={() => selectItem(item.id)}
                  style={{
                    width: "100%", padding: "7px 8px",
                    borderRadius: 7, border: "none", cursor: "pointer",
                    fontFamily: "inherit", fontSize: 10, fontWeight: 600,
                    background: activeId === item.id ? item.color + "18" : "transparent",
                    color: activeId === item.id ? item.color : "#2a3a50",
                    border: `1px solid ${activeId === item.id ? item.color + "44" : "transparent"}`,
                    textAlign: "left", display: "flex", alignItems: "center", gap: 6,
                    transition: "all 0.15s", marginBottom: 2,
                    whiteSpace: "nowrap", overflow: "hidden",
                  }}
                  onMouseEnter={e => {
                    if (activeId !== item.id) {
                      e.currentTarget.style.background = item.color + "0d";
                      e.currentTarget.style.color = item.color + "cc";
                    }
                  }}
                  onMouseLeave={e => {
                    if (activeId !== item.id) {
                      e.currentTarget.style.background = "transparent";
                      e.currentTarget.style.color = "#2a3a50";
                    }
                  }}
                >
                  <span style={{ fontSize: 13, flexShrink: 0 }}>{item.icon}</span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* ── MAIN CONTENT ────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {/* Top bar */}
        <div style={{
          height: 48, background: "#05070f",
          borderBottom: "1px solid #1a2535",
          display: "flex", alignItems: "center",
          padding: "0 16px", gap: 12, flexShrink: 0,
        }}>
          {/* Sidebar toggle */}
          <button
            onClick={() => setSidebar(o => !o)}
            style={{
              background: "#0a0d1a", border: "1px solid #1a2535",
              borderRadius: 6, padding: "5px 8px", cursor: "pointer",
              color: "#4a6080", fontSize: 14, fontFamily: "inherit",
              transition: "all 0.2s",
            }}
          >{sidebarOpen ? "◀" : "▶"}</button>

          {/* Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#2a3a50" }}>
            <span
              style={{ cursor: "pointer", color: activeId ? "#2a3a50" : "#22d3ee" }}
              onClick={() => { setActiveId(null); setTab("animation"); }}
            >Home</span>
            {activeItem && (
              <>
                <span>›</span>
                <span style={{ color: activeItem.color, fontWeight: 800 }}>
                  {activeItem.icon} {activeItem.label}
                </span>
              </>
            )}
          </div>

          {/* Tab bar (only when an item is selected) */}
          {activeItem && (
            <div style={{ marginLeft: "auto" }}>
              <TabBar activeTab={tab} setActiveTab={setTab} color={activeItem.color} />
            </div>
          )}
        </div>

        {/* Scrollable content area */}
        <div style={{ flex: 1, overflowY: "auto" }}>
          {/* HOME */}
          {!activeId && (
            <HomeScreen onSelect={selectItem} />
          )}

          {/* ANIMATION or DOC */}
          {activeItem && (
            <div>
              {tab === "animation" && (
                <Suspense fallback={<Spinner color={activeItem.color} />}>
                  <activeItem.Component />
                </Suspense>
              )}
              {tab === "docs" && (
                <div style={{ padding: "24px 16px" }}>
                  <DocViewer doc={DOCS[activeItem.docKey]} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap');
        * { box-sizing: border-box; }
        button:focus { outline: none; }
        @keyframes fadeIn { from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)} }
      `}</style>
    </div>
  );
}
