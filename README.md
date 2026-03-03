# ☕ Java Interactive Animations

A React app with **12 interactive animations** + full documentation for core Java concepts.
Each animation is a **separate file** — loaded lazily on demand.

---

## 🗂️ Project Structure

```
java-master-app/
├── public/
│   └── index.html
├── src/
│   ├── App.jsx              ← navigation shell, sidebar, tab switcher
│   ├── DocViewer.jsx        ← renders documentation (code blocks, tables)
│   ├── docs.js              ← all documentation content
│   ├── index.js
│   └── animations/          ← each topic is a standalone file
│       ├── volatile-diagram.jsx
│       ├── synchronized-diagram.jsx
│       ├── atomic-integer-diagram.jsx
│       ├── producer-consumer.jsx
│       ├── executor-service-diagram.jsx
│       ├── hashmap-animation.jsx
│       ├── concurrent-hashmap.jsx
│       ├── java-collections.jsx
│       ├── java-streams.jsx
│       ├── java21-features.jsx
│       ├── oop-pillars.jsx
│       └── overload-vs-override.jsx
└── package.json
```

---

## 🚀 Setup & Run

```bash
# Install dependencies
npm install

# Start development server
npm start
# → opens http://localhost:3000
```

---

## 📚 Topics Covered

### 🧵 Concurrency
| Animation | What it shows |
|---|---|
| `volatile` | Memory barriers, CPU cache vs main memory, store/load barriers |
| `synchronized` | Monitor lock, entry set, wait/notify, thread blocking |
| `AtomicInteger & CAS` | Compare-And-Swap, spin retry, ABA problem, LongAdder |
| `Producer-Consumer` | wait()/notify() bounded buffer, BlockingQueue |
| `ExecutorService` | Thread pool lifecycle, task queue, rejection policies |

### 🗂️ Collections
| Animation | What it shows |
|---|---|
| `Collections Framework` | Full JCF — List/Set/Map/Queue with complexity & demos |
| `HashMap Internals` | hashCode → spread → bucket index → chain → treeify → resize |
| `ConcurrentHashMap` | CAS on empty bins, bin-level locking, lock-free reads, vtable |

### 🌊 Streams & Modern Java
| Animation | What it shows |
|---|---|
| `Stream API` | Pipeline laziness, intermediate/terminal ops, flatMap, reduce, groupBy |
| `Java 21 Features` | Virtual Threads, Pattern Matching, Record Patterns, Sequenced Collections |

### 🏛️ OOP
| Animation | What it shows |
|---|---|
| `4 Pillars of OOP` | Encapsulation, Inheritance, Polymorphism, Abstraction with live demos |
| `Overloading vs Overriding` | Compile-time dispatch vs JVM vtable runtime dispatch |

---

## ✨ Features

- **Sidebar navigation** with topic groups — collapsible
- **Animation tab** — runs the interactive demo
- **Documentation tab** — full reference with code blocks, tables, bullet points
- **Lazy loading** — each animation loaded only when clicked (React.lazy + Suspense)
- **Copy buttons** on all code blocks
- All animations have **speed controls** (🐢 / ▶ / 🚀) and **RUN / STOP / RESET**
# JavaAnimationLearing
