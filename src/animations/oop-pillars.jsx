import { useState, useRef, useCallback, useEffect } from "react";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── PILLAR DATA ─────────────────────────────────────────────────────────────
const PILLARS = [
  {
    id: "encapsulation",
    num: "01",
    title: "Encapsulation",
    icon: "🔒",
    color: "#f43f5e",
    glyph: "E",
    tagline: "Hide the data. Expose the behaviour.",
    summary: "Encapsulation bundles data (fields) and methods that operate on the data into a single class, and restricts direct access to some components using access modifiers.",
    analogy: "A capsule pill: the medicine (data) is inside, you only interact with the outer shell (public methods).",
    concept: [
      { label: "private", desc: "Fields hidden from outside world", color: "#ef4444" },
      { label: "public",  desc: "Controlled access via getters/setters", color: "#4ade80" },
      { label: "this",    desc: "Refers to current object instance", color: "#facc15" },
    ],
    before: {
      title: "Without Encapsulation",
      code: `class BankAccount {
    public double balance; // ❌ anyone can touch!
    public String pin;     // ❌ exposed secret
}

// Anywhere in code:
account.balance = -99999; // ❌ no validation!
account.pin = "0000";     // ❌ security breach`,
      issues: ["No validation on writes", "Fields can be set to invalid states", "Security data exposed", "Impossible to change internals later"],
    },
    after: {
      title: "With Encapsulation",
      code: `class BankAccount {
    private double balance;   // ✅ hidden
    private String pin;       // ✅ hidden

    public void deposit(double amount) {
        if (amount > 0)           // ✅ validate!
            balance += amount;
    }
    public double getBalance() {
        return balance;           // ✅ read-only
    }
    public boolean checkPin(String input) {
        return pin.equals(input); // ✅ never expose pin
    }
}`,
      benefits: ["Validation enforced on every write", "Internal representation can change freely", "Invariants always maintained", "Testable and secure API"],
    },
  },
  {
    id: "inheritance",
    num: "02",
    title: "Inheritance",
    icon: "🌳",
    color: "#fb923c",
    glyph: "I",
    tagline: "Build on what exists. Don't repeat yourself.",
    summary: "Inheritance lets a class (child/subclass) acquire fields and methods from another class (parent/superclass), enabling code reuse and establishing IS-A relationships.",
    analogy: "A child inherits traits from a parent — eye colour, height — but can also develop their own unique traits on top.",
    concept: [
      { label: "extends",   desc: "Child inherits from parent class", color: "#fb923c" },
      { label: "super()",   desc: "Call parent constructor/method", color: "#facc15" },
      { label: "@Override", desc: "Redefine parent behaviour in child", color: "#4ade80" },
    ],
    before: {
      title: "Without Inheritance — Duplication",
      code: `class Dog {
    String name; int age;
    void eat()   { System.out.println(name+" eats"); }
    void sleep() { System.out.println(name+" sleeps"); }
    void bark()  { System.out.println("Woof!"); }
}
class Cat {
    String name; int age;           // ❌ copy-paste!
    void eat()   { System.out.println(name+" eats"); }  // ❌ duplicate
    void sleep() { System.out.println(name+" sleeps"); }// ❌ duplicate
    void meow()  { System.out.println("Meow!"); }
}`,
      issues: ["Code duplicated across classes", "Bug fix must be applied everywhere", "Changes ripple uncontrollably", "Violates DRY principle"],
    },
    after: {
      title: "With Inheritance",
      code: `class Animal {              // parent
    String name; int age;
    void eat()   { System.out.println(name+" eats"); }
    void sleep() { System.out.println(name+" sleeps"); }
}

class Dog extends Animal {  // ✅ inherits eat, sleep
    void bark() { System.out.println("Woof!"); }
}

class Cat extends Animal {  // ✅ inherits eat, sleep
    @Override
    void eat() {            // ✅ customise if needed
        System.out.println(name+" eats fish");
    }
    void meow() { System.out.println("Meow!"); }
}`,
      benefits: ["Shared code in one place", "Bug fix propagates automatically", "IS-A relationship modelled cleanly", "Extensible without modification"],
    },
  },
  {
    id: "polymorphism",
    num: "03",
    title: "Polymorphism",
    icon: "🎭",
    color: "#a78bfa",
    glyph: "P",
    tagline: "One interface. Many forms.",
    summary: "Polymorphism allows objects of different classes to be treated as objects of a common supertype. The correct method is chosen at runtime (dynamic dispatch) based on the actual object type.",
    analogy: "A remote control (interface) can operate a TV, AC, or fan (different implementations) — same button, different behaviour.",
    concept: [
      { label: "override",  desc: "Runtime polymorphism — dynamic dispatch", color: "#a78bfa" },
      { label: "overload",  desc: "Compile-time polymorphism — same name, diff params", color: "#22d3ee" },
      { label: "upcasting", desc: "Treat child as parent type", color: "#fb923c" },
    ],
    before: {
      title: "Without Polymorphism — if/else everywhere",
      code: `void makeSound(Object animal) {
    if (animal instanceof Dog) {
        ((Dog)animal).bark();    // ❌ cast
    } else if (animal instanceof Cat) {
        ((Cat)animal).meow();    // ❌ cast
    } else if (animal instanceof Bird) {
        ((Bird)animal).chirp();  // ❌ grows forever
    }
    // every new animal = edit this method 😱
}`,
      issues: ["instanceof chains grow with every new class", "Manual casting — ClassCastException risk", "Open/Closed principle violated", "Hard to extend without modifying"],
    },
    after: {
      title: "With Polymorphism",
      code: `abstract class Animal {
    abstract void makeSound(); // contract
}
class Dog  extends Animal {
    @Override void makeSound() { System.out.println("Woof!"); }
}
class Cat  extends Animal {
    @Override void makeSound() { System.out.println("Meow!"); }
}
class Bird extends Animal {
    @Override void makeSound() { System.out.println("Tweet!"); }
}

// ✅ Same code works for ALL animals — now and future!
List<Animal> zoo = List.of(new Dog(), new Cat(), new Bird());
zoo.forEach(Animal::makeSound); // JVM picks correct method
// Output: Woof! Meow! Tweet!`,
      benefits: ["Zero instanceof chains", "New animal = new class only, no changes elsewhere", "Extensible by default", "Open/Closed principle satisfied"],
    },
  },
  {
    id: "abstraction",
    num: "04",
    title: "Abstraction",
    icon: "🎨",
    color: "#22d3ee",
    glyph: "A",
    tagline: "Show what. Hide how.",
    summary: "Abstraction hides complex implementation details and exposes only essential features. Achieved via abstract classes and interfaces in Java.",
    analogy: "Driving a car: you use the steering wheel and pedals (interface) without knowing how the engine, gearbox, or fuel injection works internally.",
    concept: [
      { label: "abstract", desc: "Class/method with no implementation — must override", color: "#22d3ee" },
      { label: "interface", desc: "Pure contract — no state, only method signatures", color: "#4ade80" },
      { label: "implements", desc: "Class fulfils an interface contract", color: "#a78bfa" },
    ],
    before: {
      title: "Without Abstraction",
      code: `// Users must know everything about implementation
class MySQLDatabase {
    private Connection conn;
    public void connectToMySQL(String url, int port,
        String user, String pass, String db) { ... }
    public ResultSet executeQuery(String sql) { ... }
    public void closeConnection() { ... }
}
// Switching to PostgreSQL = rewrite everything 😱
// No contract enforced — easy to misuse`,
      issues: ["Tightly coupled to implementation", "Switching DB requires rewriting all callers", "No enforced contract", "Exposes unnecessary complexity"],
    },
    after: {
      title: "With Abstraction (interface)",
      code: `interface Database {          // ✅ contract only
    void connect(String url);
    List<Map> query(String sql);
    void close();
}

class MySQLDatabase implements Database {
    @Override public void connect(String url) { /* MySQL impl */ }
    @Override public List<Map> query(String sql) { /* MySQL */ }
    @Override public void close() { /* MySQL */ }
}
class PostgresDatabase implements Database {
    @Override public void connect(String url) { /* PG impl */ }
    @Override public List<Map> query(String sql) { /* PG */ }
    @Override public void close() { /* PG */ }
}

// Caller only knows the interface — zero coupling!
Database db = new MySQLDatabase();     // swap freely
db.connect("jdbc:mysql://...");
db.query("SELECT * FROM users");`,
      benefits: ["Swap implementations with zero caller changes", "Contract enforced at compile time", "Easy to mock/test", "Decoupled architecture"],
    },
  },
];

// ── Encapsulation Demo ───────────────────────────────────────────────────────
function EncapsulationDemo({ color }) {
  const [balance, setBalance] = useState(1000);
  const [pin] = useState("1234");
  const [input, setInput] = useState("");
  const [depositAmt, setDepositAmt] = useState("500");
  const [log, setLog] = useState([]);
  const [shake, setShake] = useState(false);
  const [glow, setGlow] = useState(false);

  const addLog = (msg, type) => setLog((l) => [...l.slice(-4), { msg, type, id: Date.now() + Math.random() }]);

  const doDeposit = () => {
    const amt = parseFloat(depositAmt);
    if (isNaN(amt) || amt <= 0) {
      setShake(true); setTimeout(() => setShake(false), 500);
      addLog(`deposit(${depositAmt}) → ❌ REJECTED: amount must be > 0`, "error");
    } else {
      setBalance((b) => b + amt);
      setGlow(true); setTimeout(() => setGlow(false), 600);
      addLog(`deposit(${amt}) → ✅ balance updated to ${(balance + amt).toFixed(2)}`, "success");
    }
  };

  const doWithdraw = () => {
    const amt = parseFloat(depositAmt);
    if (isNaN(amt) || amt <= 0) {
      addLog(`withdraw(${depositAmt}) → ❌ REJECTED`, "error");
    } else if (amt > balance) {
      setShake(true); setTimeout(() => setShake(false), 500);
      addLog(`withdraw(${amt}) → ❌ REJECTED: insufficient funds`, "error");
    } else {
      setBalance((b) => b - amt);
      addLog(`withdraw(${amt}) → ✅ balance updated to ${(balance - amt).toFixed(2)}`, "success");
    }
  };

  const checkPin = () => {
    const ok = input === pin;
    addLog(`checkPin("${input}") → ${ok ? "✅ Access granted" : "❌ Wrong PIN — actual PIN never exposed"}`, ok ? "success" : "error");
    setInput("");
  };

  const logColors = { success: "#4ade80", error: "#ef4444", info: "#64748b" };

  return (
    <div style={{ background: "#08050a", borderRadius: 14, padding: 16, border: `1px solid ${color}22` }}>
      {/* Object diagram */}
      <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
        {/* Private fields (locked) */}
        <div style={{ flex: 1, background: "#0d060a", border: "1px solid #ef444433", borderRadius: 10, padding: 10 }}>
          <div style={{ fontSize: 8, color: "#ef4444", letterSpacing: 2, marginBottom: 8, textTransform: "uppercase" }}>🔒 private fields</div>
          <div style={{ marginBottom: 6 }}>
            <div style={{ fontSize: 8, color: "#2a3a50" }}>double balance</div>
            <div style={{ fontSize: 14, fontWeight: 800, color: "#ef4444", filter: "blur(4px)", userSelect: "none" }}>████</div>
          </div>
          <div>
            <div style={{ fontSize: 8, color: "#2a3a50" }}>String pin</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: "#ef4444", filter: "blur(4px)", userSelect: "none" }}>████</div>
          </div>
        </div>

        {/* Public API */}
        <div style={{ flex: 2, background: "#04090a", border: `1px solid ${color}33`, borderRadius: 10, padding: 10,
          boxShadow: glow ? `0 0 20px ${color}44` : "none", transition: "box-shadow 0.4s",
          animation: shake ? "shake 0.4s ease" : "none",
        }}>
          <div style={{ fontSize: 8, color, letterSpacing: 2, marginBottom: 8, textTransform: "uppercase" }}>✅ public API</div>

          {/* Balance display (read-only) */}
          <div style={{ background: "#080c12", borderRadius: 8, padding: "8px 12px", marginBottom: 8, border: "1px solid #1a2535" }}>
            <div style={{ fontSize: 8, color: "#2a3a50" }}>getBalance() → read-only</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#4ade80" }}>${balance.toFixed(2)}</div>
          </div>

          {/* Amount input */}
          <div style={{ display: "flex", gap: 4, marginBottom: 6 }}>
            <input value={depositAmt} onChange={(e) => setDepositAmt(e.target.value)}
              style={{ flex: 1, padding: "6px 8px", borderRadius: 6, border: "1px solid #1a2535", background: "#080c12", color: "#e2e8f0", fontFamily: "inherit", fontSize: 10, outline: "none" }} />
            <button onClick={doDeposit} style={{ padding: "6px 10px", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 9, fontWeight: 800, background: "#4ade8022", color: "#4ade80", border: "1px solid #4ade8044" }}>deposit()</button>
            <button onClick={doWithdraw} style={{ padding: "6px 10px", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 9, fontWeight: 800, background: "#f43f5e22", color: "#f43f5e", border: "1px solid #f43f5e44" }}>withdraw()</button>
          </div>

          {/* PIN check */}
          <div style={{ display: "flex", gap: 4 }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="enter PIN" type="password"
              style={{ flex: 1, padding: "6px 8px", borderRadius: 6, border: "1px solid #1a2535", background: "#080c12", color: "#e2e8f0", fontFamily: "inherit", fontSize: 10, outline: "none" }} />
            <button onClick={checkPin} style={{ padding: "6px 12px", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 9, fontWeight: 800, background: "#facc1522", color: "#facc15", border: "1px solid #facc1544" }}>checkPin()</button>
          </div>
        </div>
      </div>

      {/* Log */}
      <div style={{ minHeight: 52 }}>
        {log.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: logColors[l.type], marginBottom: 2, animation: "fadeIn 0.2s ease" }}>› {l.msg}</div>
        ))}
      </div>
    </div>
  );
}

// ── Inheritance Demo ─────────────────────────────────────────────────────────
function InheritanceDemo({ color }) {
  const [running, setRunning] = useState(false);
  const [nodes, setNodes] = useState([]);
  const [activeNode, setActiveNode] = useState(null);
  const [callLog, setCallLog] = useState([]);
  const stopRef = useRef(false);

  const TREE = [
    { id: "Animal", parent: null,     x: 50, y: 8,  color: "#fb923c", fields: ["name","age"], methods: ["eat()","sleep()"] },
    { id: "Dog",    parent: "Animal", x: 25, y: 42, color: "#facc15", fields: ["breed"],      methods: ["bark()","eat() ↑"] },
    { id: "Cat",    parent: "Animal", x: 50, y: 42, color: "#f472b6", fields: [],             methods: ["meow()","eat() @Override"] },
    { id: "Bird",   parent: "Animal", x: 75, y: 42, color: "#4ade80", fields: ["wingspan"],   methods: ["chirp()","fly()"] },
    { id: "Poodle", parent: "Dog",    x: 20, y: 76, color: "#a78bfa", fields: ["cutLevel"],   methods: ["pose()"] },
    { id: "Husky",  parent: "Dog",    x: 35, y: 76, color: "#22d3ee", fields: [],             methods: ["sled()"] },
  ];

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setCallLog([]);
    setNodes([]);

    for (let n of TREE) {
      if (stopRef.current) return setRunning(false);
      setNodes((prev) => [...prev, n]);
      setActiveNode(n.id);
      setCallLog((l) => [...l.slice(-5), { msg: `class ${n.id}${n.parent ? ` extends ${n.parent}` : ""} { ${n.methods.join(", ")} }`, color: n.color, id: Date.now() }]);
      await sleep(500);
    }

    await sleep(400);
    // Show method resolution
    for (let call of [
      { cls: "Poodle", method: "eat()", resolves: "Animal.eat()", note: "inherited from Animal" },
      { cls: "Cat",    method: "eat()", resolves: "Cat.eat()",    note: "@Override in Cat" },
      { cls: "Husky",  method: "bark()", resolves: "Dog.bark()",  note: "inherited from Dog" },
    ]) {
      if (stopRef.current) return setRunning(false);
      setActiveNode(call.cls);
      setCallLog((l) => [...l.slice(-5), { msg: `${call.cls}.${call.method} → ${call.resolves} (${call.note})`, color: "#4ade80", id: Date.now() + Math.random() }]);
      await sleep(700);
    }

    setActiveNode(null);
    setRunning(false);
  };

  const reset = () => { stopRef.current = true; setRunning(false); setNodes([]); setActiveNode(null); setCallLog([]); };

  return (
    <div style={{ background: "#080a05", borderRadius: 14, padding: 14, border: `1px solid ${color}22` }}>
      {/* Tree SVG */}
      <svg viewBox="0 0 100 100" style={{ width: "100%", height: 220 }}>
        {/* Edges */}
        {TREE.filter((n) => n.parent).map((n) => {
          const parent = TREE.find((p) => p.id === n.parent);
          return <line key={n.id} x1={parent.x} y1={parent.y + 6} x2={n.x} y2={n.y - 2}
            stroke={n.color + "55"} strokeWidth="0.6" strokeDasharray="2,1" />;
        })}
        {/* Nodes */}
        {nodes.map((n) => (
          <g key={n.id}>
            <rect x={n.x - 10} y={n.y - 4} width={20} height={10} rx="2"
              fill={n.color + (activeNode === n.id ? "33" : "18")}
              stroke={n.color + (activeNode === n.id ? "" : "66")}
              strokeWidth={activeNode === n.id ? "1.2" : "0.7"}
              style={{ filter: activeNode === n.id ? `drop-shadow(0 0 3px ${n.color})` : "none" }}
            />
            <text x={n.x} y={n.y + 2} textAnchor="middle" fill={n.color} fontSize="3.2" fontWeight="bold">{n.id}</text>
            {n.methods.slice(0, 2).map((m, i) => (
              <text key={i} x={n.x} y={n.y + 5 + i * 2.5} textAnchor="middle" fill={n.color + "88"} fontSize="2">{m}</text>
            ))}
          </g>
        ))}
      </svg>

      <div style={{ minHeight: 52, marginBottom: 8 }}>
        {callLog.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: l.color, marginBottom: 2, animation: "fadeIn 0.2s ease" }}>› {l.msg}</div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={running ? reset : run} style={{ flex: 1, padding: "8px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 10, fontWeight: 800, background: running ? "#ef444422" : color + "22", color: running ? "#ef4444" : color, border: `1px solid ${running ? "#ef444444" : color + "44"}` }}>
          {running ? "⏹ STOP" : "▶ BUILD TREE"}
        </button>
        <button onClick={reset} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #1a2535", background: "transparent", color: "#2a3a50", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
      </div>
    </div>
  );
}

// ── Polymorphism Demo ────────────────────────────────────────────────────────
function PolymorphismDemo({ color }) {
  const [running, setRunning] = useState(false);
  const [animals, setAnimals] = useState([]);
  const [calling, setCalling] = useState(null);
  const [log, setLog] = useState([]);
  const stopRef = useRef(false);

  const ZOO = [
    { type: "Dog",  sound: "Woof! 🐕",  color: "#facc15", icon: "🐕" },
    { type: "Cat",  sound: "Meow! 🐱",  color: "#f472b6", icon: "🐱" },
    { type: "Bird", sound: "Tweet! 🐦", color: "#4ade80", icon: "🐦" },
    { type: "Dog",  sound: "Woof! 🐕",  color: "#facc15", icon: "🐕" },
    { type: "Cat",  sound: "Meow! 🐱",  color: "#f472b6", icon: "🐱" },
  ];

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setLog([]);
    setAnimals(ZOO.map((a, i) => ({ ...a, id: i, state: "idle" })));
    await sleep(400);

    setLog((l) => [...l, { msg: "List<Animal> zoo = List.of(dog, cat, bird, dog, cat)", color: "#64748b", id: Date.now() }]);
    await sleep(500);
    setLog((l) => [...l, { msg: "zoo.forEach(Animal::makeSound)  ← same call, different behaviour!", color: color, id: Date.now() }]);
    await sleep(500);

    for (let i = 0; i < ZOO.length; i++) {
      if (stopRef.current) return setRunning(false);
      setCalling(i);
      setAnimals((prev) => prev.map((a) => a.id === i ? { ...a, state: "calling" } : a));
      await sleep(300);
      setAnimals((prev) => prev.map((a) => a.id === i ? { ...a, state: "spoke" } : a));
      setLog((l) => [...l.slice(-5), { msg: `animal[${i}] (${ZOO[i].type}) → makeSound() → "${ZOO[i].sound}"`, color: ZOO[i].color, id: Date.now() + i }]);
      await sleep(550);
    }

    setCalling(null);
    setLog((l) => [...l, { msg: "✅ Same interface. 3 different behaviours. Zero if/else.", color: "#4ade80", id: Date.now() }]);
    setRunning(false);
  };

  const reset = () => { stopRef.current = true; setRunning(false); setAnimals([]); setCalling(null); setLog([]); };

  return (
    <div style={{ background: "#09060f", borderRadius: 14, padding: 14, border: `1px solid ${color}22` }}>
      {/* Reference type: Animal */}
      <div style={{ background: "#0d0a16", borderRadius: 8, padding: "8px 12px", marginBottom: 10, border: `1px solid ${color}33`, fontSize: 10, color: color }}>
        <span style={{ color: "#64748b" }}>Animal</span> a; <span style={{ color: "#64748b" }}>← reference type is </span>Animal<span style={{ color: "#64748b" }}>, runtime type is </span><span style={{ color: "#f472b6" }}>Cat</span><span style={{ color: "#64748b" }}>/</span><span style={{ color: "#facc15" }}>Dog</span><span style={{ color: "#64748b" }}>/</span><span style={{ color: "#4ade80" }}>Bird</span>
      </div>

      <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
        {animals.map((a) => (
          <div key={a.id} style={{
            background: a.color + (a.state === "spoke" ? "22" : "0a"),
            border: `1.5px solid ${a.color}${a.state === "calling" ? "" : "44"}`,
            borderRadius: 10, padding: "8px 10px", textAlign: "center", minWidth: 60,
            boxShadow: a.state === "calling" ? `0 0 16px ${a.color}88` : "none",
            transition: "all 0.3s",
            animation: a.state === "calling" ? "bounce 0.4s ease" : "none",
          }}>
            <div style={{ fontSize: 22 }}>{a.icon}</div>
            <div style={{ fontSize: 8, color: a.color, fontWeight: 800 }}>{a.type}</div>
            {a.state === "spoke" && <div style={{ fontSize: 8, color: a.color + "cc", marginTop: 2 }}>{a.sound}</div>}
          </div>
        ))}
      </div>

      <div style={{ minHeight: 70, marginBottom: 8 }}>
        {log.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: l.color, marginBottom: 2, animation: "fadeIn 0.2s ease" }}>› {l.msg}</div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={running ? reset : run} style={{ flex: 1, padding: "8px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 10, fontWeight: 800, background: running ? "#ef444422" : color + "22", color: running ? "#ef4444" : color, border: `1px solid ${running ? "#ef444444" : color + "44"}` }}>
          {running ? "⏹ STOP" : "▶ RUN ZOO"}
        </button>
        <button onClick={reset} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #1a2535", background: "transparent", color: "#2a3a50", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
      </div>
    </div>
  );
}

// ── Abstraction Demo ─────────────────────────────────────────────────────────
function AbstractionDemo({ color }) {
  const [activeDb, setActiveDb] = useState("MySQL");
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState([]);
  const [queryResult, setQueryResult] = useState(null);
  const stopRef = useRef(false);

  const DBS = {
    MySQL:    { color: "#fb923c", icon: "🐬", impl: "MySQLDatabase" },
    Postgres: { color: "#22d3ee", icon: "🐘", impl: "PostgresDatabase" },
    MongoDB:  { color: "#4ade80", icon: "🍃", impl: "MongoDatabase" },
  };

  const addLog = (msg, c = "#64748b") => setLog((l) => [...l.slice(-5), { msg, c, id: Date.now() + Math.random() }]);

  const run = async () => {
    stopRef.current = false;
    setRunning(true);
    setQueryResult(null);
    const db = DBS[activeDb];

    addLog(`Database db = new ${db.impl}(); // ✅ only interface visible to caller`, color);
    await sleep(600);
    addLog(`db.connect("jdbc://..."); // same call regardless of DB`, color);
    await sleep(600);
    addLog(`db.query("SELECT * FROM users"); // caller doesn't know HOW it works`, color);
    await sleep(600);
    setQueryResult({ db: activeDb, icon: db.icon, rows: 42, color: db.color });
    addLog(`✅ Result: 42 rows from ${activeDb} — implementation hidden!`, "#4ade80");
    await sleep(500);
    addLog(`db.close(); // clean up — same API for all DBs`, color);
    setRunning(false);
  };

  const reset = () => { stopRef.current = true; setRunning(false); setLog([]); setQueryResult(null); };

  return (
    <div style={{ background: "#04090c", borderRadius: 14, padding: 14, border: `1px solid ${color}22` }}>
      {/* Interface contract */}
      <div style={{ background: "#070d0f", border: `1px solid ${color}33`, borderRadius: 10, padding: 10, marginBottom: 10 }}>
        <div style={{ fontSize: 8, color, letterSpacing: 2, marginBottom: 6, textTransform: "uppercase" }}>interface Database — the contract</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {["connect(url)","query(sql)","close()"].map((m) => (
            <div key={m} style={{ background: color + "18", border: `1px solid ${color}44`, borderRadius: 5, padding: "3px 8px", fontSize: 9, color, fontWeight: 700 }}>{m}</div>
          ))}
        </div>
      </div>

      {/* Implementations */}
      <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
        {Object.entries(DBS).map(([name, d]) => (
          <button key={name} onClick={() => { reset(); setActiveDb(name); }} style={{
            flex: 1, padding: "8px", borderRadius: 8, border: "none", cursor: "pointer",
            fontFamily: "inherit", fontSize: 9, fontWeight: 700, textAlign: "center",
            background: activeDb === name ? d.color + "22" : "#080c10",
            color: activeDb === name ? d.color : "#2a3a50",
            border: `1px solid ${activeDb === name ? d.color + "66" : "#1a2535"}`,
            transition: "all 0.2s",
          }}>
            <div style={{ fontSize: 16, marginBottom: 2 }}>{d.icon}</div>
            <div>{name}</div>
            <div style={{ fontSize: 7, color: activeDb === name ? d.color + "88" : "#1a2535" }}>implements Database</div>
          </button>
        ))}
      </div>

      {queryResult && (
        <div style={{ background: queryResult.color + "15", border: `1px solid ${queryResult.color}44`, borderRadius: 8, padding: "8px 12px", marginBottom: 8, animation: "popIn 0.3s ease" }}>
          <span style={{ fontSize: 16 }}>{queryResult.icon}</span>
          <span style={{ fontSize: 10, color: queryResult.color, fontWeight: 800, marginLeft: 6 }}>{queryResult.rows} rows returned from {queryResult.db}</span>
        </div>
      )}

      <div style={{ minHeight: 60, marginBottom: 8 }}>
        {log.map((l) => (
          <div key={l.id} style={{ fontSize: 9, color: l.c, marginBottom: 2, animation: "fadeIn 0.2s ease" }}>› {l.msg}</div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 6 }}>
        <button onClick={running ? reset : run} style={{ flex: 1, padding: "8px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 10, fontWeight: 800, background: running ? "#ef444422" : color + "22", color: running ? "#ef4444" : color, border: `1px solid ${running ? "#ef444444" : color + "44"}` }}>
          {running ? "⏹ STOP" : `▶ DEMO ${activeDb}`}
        </button>
        <button onClick={reset} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #1a2535", background: "transparent", color: "#2a3a50", cursor: "pointer", fontFamily: "inherit", fontSize: 9 }}>RESET</button>
      </div>
    </div>
  );
}

// ── MAIN ─────────────────────────────────────────────────────────────────────
export default function OOPPillars() {
  const [active, setActive] = useState(0);
  const [codeView, setCodeView] = useState("after");
  const pillar = PILLARS[active];

  return (
    <div style={{
      minHeight: "100vh",
      background: "#02030a",
      fontFamily: "'JetBrains Mono', monospace",
      color: "#e2e8f0",
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "24px 12px",
    }}>
      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 22 }}>
        <div style={{ fontSize: 9, letterSpacing: 6, color: "#1a2535", marginBottom: 5, textTransform: "uppercase" }}>Object-Oriented Programming</div>
        <h1 style={{
          fontSize: "clamp(20px, 4.5vw, 40px)", fontWeight: 800, margin: 0, letterSpacing: -1,
          background: "linear-gradient(135deg, #f43f5e, #fb923c, #a78bfa, #22d3ee)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
        }}>The 4 Pillars of OOP</h1>
        <p style={{ color: "#1a3050", fontSize: 10, marginTop: 5 }}>
          Encapsulation · Inheritance · Polymorphism · Abstraction
        </p>
      </div>

      {/* 4 pillar selector */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6, marginBottom: 20, width: "100%", maxWidth: 820 }}>
        {PILLARS.map((p, i) => (
          <button key={p.id} onClick={() => { setActive(i); setCodeView("after"); }} style={{
            padding: "12px 8px", borderRadius: 12, border: "none", cursor: "pointer",
            fontFamily: "inherit", textAlign: "center",
            background: active === i ? p.color + "1a" : "#0a0d1a",
            border: `1.5px solid ${active === i ? p.color : "#1a2535"}`,
            transition: "all 0.25s",
            boxShadow: active === i ? `0 0 18px ${p.color}22` : "none",
          }}>
            <div style={{ fontSize: 24, marginBottom: 4 }}>{p.icon}</div>
            <div style={{ fontSize: 10, fontWeight: 800, color: active === i ? p.color : "#4a6080" }}>{p.title}</div>
            <div style={{ fontSize: 8, color: "#1a2535", marginTop: 2 }}>{p.num}</div>
          </button>
        ))}
      </div>

      <div style={{ width: "100%", maxWidth: 820 }}>
        {/* Hero */}
        <div style={{ background: "#0a0d1a", borderRadius: 14, padding: 16, marginBottom: 14, border: `1px solid ${pillar.color}33`,
          background: `linear-gradient(135deg, ${pillar.color}08, #0a0d1a)` }}>
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div style={{ fontSize: 48, lineHeight: 1 }}>{pillar.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 8, color: pillar.color + "88", letterSpacing: 2, marginBottom: 4 }}>PILLAR {pillar.num}</div>
              <h2 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 800, color: pillar.color }}>{pillar.title}</h2>
              <div style={{ fontSize: 12, fontStyle: "italic", color: pillar.color + "88", marginBottom: 8 }}>"{pillar.tagline}"</div>
              <div style={{ fontSize: 10, color: "#4a6080", lineHeight: 1.7, marginBottom: 8 }}>{pillar.summary}</div>
              <div style={{ background: "#06080f", borderRadius: 8, padding: "8px 12px", border: "1px solid #1a2535", fontSize: 9, color: "#64748b" }}>
                💡 <span style={{ color: pillar.color }}>Analogy:</span> {pillar.analogy}
              </div>
            </div>
          </div>
        </div>

        {/* Concepts row */}
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          {pillar.concept.map((c) => (
            <div key={c.label} style={{ flex: 1, background: "#0a0d1a", border: `1px solid ${c.color}33`, borderRadius: 10, padding: "10px 12px" }}>
              <code style={{ fontSize: 11, color: c.color, fontWeight: 800, fontFamily: "inherit" }}>{c.label}</code>
              <div style={{ fontSize: 9, color: "#2a3a50", marginTop: 4, lineHeight: 1.5 }}>{c.desc}</div>
            </div>
          ))}
        </div>

        {/* Before / After */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", gap: 4, background: "#0a0d1a", borderRadius: "10px 10px 0 0", padding: 4, border: "1px solid #1a2535", borderBottom: "none" }}>
            {["before","after"].map((tab) => (
              <button key={tab} onClick={() => setCodeView(tab)} style={{
                flex: 1, padding: "7px", borderRadius: 7, border: "none", cursor: "pointer",
                fontFamily: "inherit", fontSize: 10, fontWeight: 700,
                background: codeView === tab ? (tab === "after" ? pillar.color + "22" : "#ef444422") : "transparent",
                color: codeView === tab ? (tab === "after" ? pillar.color : "#ef4444") : "#2a3a50",
              }}>{tab === "before" ? `❌ ${pillar.before.title}` : `✅ ${pillar.after.title}`}</button>
            ))}
          </div>
          <div style={{ background: "#06080f", borderRadius: "0 0 12px 12px", border: `1px solid ${codeView === "after" ? pillar.color + "33" : "#ef444422"}`, padding: 14 }}>
            <div style={{ marginBottom: 10 }}>
              {(codeView === "before" ? pillar.before.issues : pillar.after.benefits).map((p, i) => (
                <div key={i} style={{ fontSize: 9, color: codeView === "before" ? "#ef4444" : "#4ade80", marginBottom: 4, display: "flex", gap: 6 }}>
                  <span>{codeView === "before" ? "⚠" : "✓"}</span>{p}
                </div>
              ))}
            </div>
            <pre style={{ margin: 0, fontSize: 10, lineHeight: 1.9, color: "#4a6080", fontFamily: "inherit", whiteSpace: "pre-wrap", overflowX: "auto" }}>
              {(codeView === "before" ? pillar.before.code : pillar.after.code).split("\n").map((line, i) => {
                const isComment   = line.includes("//");
                const isGood      = line.includes("✅");
                const isBad       = line.includes("❌") || line.includes("😱") || line.includes("😢");
                const isKeyword   = /\b(class|interface|abstract|extends|implements|public|private|protected|void|return|new|this|super|@Override)\b/.test(line);
                return (
                  <div key={i} style={{
                    color: isBad ? "#ef4444" : isGood ? "#4ade80" : isComment ? "#2a4060" : "#8ab4cc",
                    background: isGood ? pillar.color + "08" : "transparent",
                    borderRadius: 3, padding: "0 2px",
                  }}>{line}</div>
                );
              })}
            </pre>
          </div>
        </div>

        {/* Live demo */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 9, color: pillar.color, fontWeight: 800, letterSpacing: 3, marginBottom: 8, textTransform: "uppercase" }}>▸ Live Interactive Demo</div>
          {active === 0 && <EncapsulationDemo color={pillar.color} />}
          {active === 1 && <InheritanceDemo   color={pillar.color} />}
          {active === 2 && <PolymorphismDemo  color={pillar.color} />}
          {active === 3 && <AbstractionDemo   color={pillar.color} />}
        </div>

        {/* All 4 strip */}
        <div style={{ background: "#0a0d1a", borderRadius: 12, padding: 14, border: "1px solid #1a2535" }}>
          <div style={{ fontSize: 9, color: "#1a2535", letterSpacing: 3, marginBottom: 10, textTransform: "uppercase" }}>All 4 Pillars</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8 }}>
            {PILLARS.map((p) => (
              <div key={p.id} onClick={() => { setActive(PILLARS.indexOf(p)); setCodeView("after"); }}
                style={{ background: "#06080f", border: `1px solid ${p.color}22`, borderRadius: 10, padding: "10px 12px", cursor: "pointer", transition: "all 0.2s" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 16 }}>{p.icon}</span>
                  <span style={{ fontSize: 11, fontWeight: 800, color: p.color }}>{p.title}</span>
                </div>
                <div style={{ fontSize: 9, color: "#4a6080", fontStyle: "italic" }}>"{p.tagline}"</div>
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
        @keyframes shake  { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-6px)} 75%{transform:translateX(6px)} }
        @keyframes bounce { 0%,100%{transform:scale(1)} 50%{transform:scale(1.1)} }
      `}</style>
    </div>
  );
}
