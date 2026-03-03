// Documentation content for each animation topic
// Structure: sections → heading, content | bullets | code | table

export const DOCS = {

  volatile: {
    title: "volatile Keyword",
    color: "#00f5a0",
    icon: "⚡",
    sections: [
      {
        heading: "What is volatile?",
        content: "The volatile keyword in Java is used on variables to guarantee visibility of changes across threads. When a field is declared volatile, the Java Memory Model ensures every read of that variable comes from main memory, and every write is flushed back immediately — bypassing the CPU cache."
      },
      {
        heading: "What it DOES guarantee",
        bullets: [
          "Visibility — every thread always sees the latest written value",
          "Store barrier: write is flushed to main memory before continuing",
          "Load barrier: read always fetches from main memory (cache invalidated)",
          "Atomicity of reads/writes for long and double on 32-bit JVMs",
          "Prevents instruction reordering around the volatile access"
        ]
      },
      {
        heading: "What it does NOT guarantee",
        bullets: [
          "Atomicity of compound operations — i++ is READ + MODIFY + WRITE (not atomic even with volatile)",
          "Mutual exclusion — use synchronized or Lock for critical sections",
          "Ordering of non-volatile reads/writes relative to each other"
        ]
      },
      {
        heading: "Classic use case — shutdown flag",
        code: `class Worker extends Thread {
    private volatile boolean shutdown = false;  // volatile!

    public void requestShutdown() { shutdown = true; }

    @Override
    public void run() {
        while (!shutdown) {   // always reads from main memory
            doWork();
        }
        System.out.println("Shutting down cleanly");
    }
}

// Without volatile:
// JIT may hoist the read of 'shutdown' out of the loop
// → thread never sees the updated value → infinite loop!`
      },
      {
        heading: "Double-Checked Locking (requires volatile)",
        code: `public class Singleton {
    // volatile prevents partial construction being seen by other threads
    private static volatile Singleton instance;

    public static Singleton getInstance() {
        if (instance == null) {                // 1st check (no lock)
            synchronized (Singleton.class) {
                if (instance == null) {        // 2nd check (with lock)
                    instance = new Singleton();
                }
            }
        }
        return instance;
    }
}`
      },
      {
        heading: "volatile vs synchronized",
        table: {
          headers: ["Aspect", "volatile", "synchronized"],
          rows: [
            ["Visibility", "✅ Yes", "✅ Yes"],
            ["Atomicity (compound ops)", "❌ No", "✅ Yes"],
            ["Mutual exclusion", "❌ No", "✅ Yes"],
            ["Performance overhead", "Low", "Higher (lock acquire/release)"],
            ["Use case", "Simple flags, status vars", "Compound ops, critical sections"]
          ]
        }
      }
    ]
  },

  synchronized: {
    title: "synchronized Keyword",
    color: "#f43f5e",
    icon: "🔒",
    sections: [
      {
        heading: "What is synchronized?",
        content: "The synchronized keyword provides both mutual exclusion and visibility. Only one thread can hold a monitor lock at a time. It guarantees that the critical section is executed atomically with respect to other synchronized blocks on the same object."
      },
      {
        heading: "Monitor Lock",
        content: "Every Java object has an intrinsic monitor lock (mutex). synchronized(obj) acquires the lock, executes the block atomically, then releases it. Threads that try to acquire an already-held lock are BLOCKED (placed in the entry set) until the holder exits the synchronized block."
      },
      {
        heading: "Four forms of synchronized",
        code: `// 1. Synchronized instance method — locks on 'this'
public synchronized void increment() { count++; }

// 2. Synchronized static method — locks on Class object
public static synchronized void classOp() { total++; }

// 3. Synchronized block on 'this'
public void deposit(double amount) {
    synchronized (this) {
        balance += amount;
    }
}

// 4. Synchronized block on dedicated lock (best practice)
private final Object lock = new Object();
public void safeUpdate() {
    synchronized (lock) {
        // Only one thread here at a time
        data++;
    }
}`
      },
      {
        heading: "What synchronized guarantees",
        bullets: [
          "Mutual exclusion: only one thread executes the block at a time",
          "Visibility: on entry loads fresh values; on exit flushes all writes to main memory",
          "Happens-before: unlock of a monitor happens-before every subsequent lock of same monitor",
          "Reentrancy: same thread can re-enter a synchronized block it already holds without deadlocking"
        ]
      },
      {
        heading: "Common Pitfalls",
        bullets: [
          "Locking on different objects: two methods synchronized on different objects have NO mutual exclusion",
          "Locking on String literals / Integer.valueOf(): these are shared across JVM — never lock on them",
          "Too-wide critical sections: holding a lock for a long time kills throughput",
          "Nested locks in different order: classic deadlock recipe — always acquire in consistent order"
        ]
      },
      {
        heading: "synchronized vs ReentrantLock",
        table: {
          headers: ["Feature", "synchronized", "ReentrantLock"],
          rows: [
            ["Auto-release on exception", "✅ Always", "❌ Must use finally"],
            ["Try-lock with timeout", "❌ No", "✅ tryLock(timeout)"],
            ["Interruptible lock wait", "❌ No", "✅ lockInterruptibly()"],
            ["Multiple conditions", "❌ One wait/notify set", "✅ Multiple Condition objects"],
            ["Fairness option", "❌ Not guaranteed", "✅ new ReentrantLock(true)"],
            ["JVM optimisations", "✅ Biased/thin locking", "⚠️ Less optimised"]
          ]
        }
      }
    ]
  },

  atomic: {
    title: "AtomicInteger & CAS",
    color: "#22d3ee",
    icon: "⚛️",
    sections: [
      {
        heading: "The Problem with i++",
        content: "i++ looks like one operation but compiles to three bytecode instructions: GETFIELD (read), IADD (add 1), PUTFIELD (write). Two threads can interleave these steps and lose an update — a classic race condition. AtomicInteger solves this without any lock."
      },
      {
        heading: "Compare-And-Swap (CAS) instruction",
        content: "AtomicInteger is backed by sun.misc.Unsafe which maps to a single CPU instruction: CMPXCHG on x86. This instruction atomically: reads the current value, compares it to an expected value, writes the new value ONLY if the comparison succeeds. If another thread changed the value, CAS fails and the thread retries (spin loop). This is called optimistic concurrency."
      },
      {
        heading: "Key AtomicInteger methods",
        code: `AtomicInteger counter = new AtomicInteger(0);

counter.get()                    // read (volatile read)
counter.set(5)                   // write (volatile write)
counter.getAndIncrement()        // i++ — returns OLD value
counter.incrementAndGet()        // ++i — returns NEW value
counter.getAndDecrement()        // i--
counter.addAndGet(10)            // += 10, returns new value
counter.compareAndSet(5, 10)     // CAS: if current==5, set to 10

// Java 8+ functional updates
counter.updateAndGet(x -> x * 2);
counter.accumulateAndGet(5, Integer::sum);`
      },
      {
        heading: "java.util.concurrent.atomic package",
        bullets: [
          "AtomicInteger / AtomicLong / AtomicBoolean — primitive wrappers with CAS",
          "AtomicReference<T> — CAS on object references",
          "AtomicIntegerArray / AtomicLongArray — per-element atomic operations on arrays",
          "AtomicStampedReference<T> — reference + integer stamp, solves ABA problem",
          "LongAdder / LongAccumulator — high-throughput counters using striped cells (better than AtomicLong under high contention)"
        ]
      },
      {
        heading: "ABA Problem",
        content: "CAS can succeed spuriously when a value changes A→B→A. Thread reads A, prepares new value, but before CAS another thread changes A→B→A. Thread sees A and assumes nothing changed — but the state WAS modified. Fix: AtomicStampedReference attaches a version stamp so A/stamp=1 → B/stamp=2 → A/stamp=3 is detectable."
      },
      {
        heading: "When to use what",
        table: {
          headers: ["Scenario", "Best choice"],
          rows: [
            ["Simple counter, single variable", "AtomicInteger"],
            ["Multiple variables updated together atomically", "synchronized"],
            ["High contention counter (millions of ops/sec)", "LongAdder"],
            ["Conditional update on a reference", "AtomicReference + CAS"],
            ["Complex multi-step invariant", "synchronized / ReentrantLock"]
          ]
        }
      }
    ]
  },

  executorService: {
    title: "ExecutorService & Thread Pools",
    color: "#4ade80",
    icon: "🏊",
    sections: [
      {
        heading: "Why Thread Pools?",
        content: "Creating a new Thread per task is expensive — OS-level resource allocation, ~1 MB default stack, JVM bookkeeping. Thread pools reuse pre-created threads, bound resource usage, and eliminate startup latency. The Executor framework decouples task submission from execution mechanics."
      },
      {
        heading: "Core interfaces",
        code: `// Executor — simplest, fire and forget
Executor e = command -> new Thread(command).start();
e.execute(runnable);

// ExecutorService — adds lifecycle + Future-based results
ExecutorService es = Executors.newFixedThreadPool(4);
Future<Integer>  f  = es.submit(() -> compute());   // Callable
Future<?>        f2 = es.submit(runnable);           // Runnable
List<Future<V>>  fs = es.invokeAll(callables);       // batch
V result            = es.invokeAny(callables);       // first success

// ScheduledExecutorService — delayed and periodic
ScheduledExecutorService sched = Executors.newScheduledThreadPool(2);
sched.schedule(task, 5, TimeUnit.SECONDS);
sched.scheduleAtFixedRate(task, 0, 1, TimeUnit.SECONDS);`
      },
      {
        heading: "Factory methods — Executors.*",
        code: `// Fixed pool — n threads, unbounded LinkedBlockingQueue
Executors.newFixedThreadPool(4);

// Cached pool — 0 to Integer.MAX_VALUE threads, 60s TTL
// Great for short-lived async tasks
Executors.newCachedThreadPool();

// Single thread — one thread, sequential, auto-restarts on failure
Executors.newSingleThreadExecutor();

// Work-stealing pool (Java 8) — ForkJoinPool under the hood
Executors.newWorkStealingPool();

// Java 21 — Virtual thread per task (Project Loom)
Executors.newVirtualThreadPerTaskExecutor();`
      },
      {
        heading: "Graceful shutdown — always do this",
        code: `executor.shutdown();  // no new tasks accepted; in-flight tasks complete
try {
    if (!executor.awaitTermination(10, TimeUnit.SECONDS)) {
        List<Runnable> pending = executor.shutdownNow(); // interrupt all
        if (!executor.awaitTermination(5, TimeUnit.SECONDS))
            log.error("Pool did not terminate cleanly");
    }
} catch (InterruptedException ex) {
    executor.shutdownNow();
    Thread.currentThread().interrupt();  // restore interrupt flag
}`
      },
      {
        heading: "ThreadPoolExecutor knobs",
        table: {
          headers: ["Parameter", "Meaning"],
          rows: [
            ["corePoolSize", "Threads kept alive even when idle"],
            ["maximumPoolSize", "Upper bound — new threads created only when queue is full"],
            ["keepAliveTime", "How long excess idle threads survive before termination"],
            ["workQueue", "Where tasks wait — LinkedBlockingQueue, ArrayBlockingQueue, SynchronousQueue"],
            ["RejectedExecutionHandler", "What happens when queue is full and max threads reached"]
          ]
        }
      },
      {
        heading: "Rejection policies",
        table: {
          headers: ["Policy", "Behaviour"],
          rows: [
            ["AbortPolicy (default)", "Throws RejectedExecutionException"],
            ["CallerRunsPolicy", "Caller thread executes the task — natural back-pressure"],
            ["DiscardPolicy", "Silently drops the task"],
            ["DiscardOldestPolicy", "Drops the oldest queued task, retries submission"]
          ]
        }
      }
    ]
  },

  producerConsumer: {
    title: "Producer-Consumer (wait/notify)",
    color: "#a78bfa",
    icon: "🔄",
    sections: [
      {
        heading: "The Pattern",
        content: "Producer-Consumer decouples production rate from consumption rate using a shared bounded buffer. Producers wait when the buffer is full; consumers wait when it's empty. Java's wait()/notify() mechanism on an object monitor is the classic implementation tool."
      },
      {
        heading: "wait() / notify() / notifyAll() rules",
        code: `// MUST hold the monitor to call wait/notify
// wait() — releases the lock and suspends this thread
// notify() — wakes ONE waiting thread (chosen by JVM)
// notifyAll() — wakes ALL waiting threads (safer)

synchronized (lock) {
    while (!conditionMet) {   // ALWAYS while, never if (spurious wakeups!)
        lock.wait();          // releases lock, parks thread
                              // re-acquires lock before returning
    }
    // condition is now met — proceed safely
}

synchronized (lock) {
    doWork();
    lock.notifyAll();  // prefer notifyAll() to avoid missed signals
}`
      },
      {
        heading: "Classic bounded buffer",
        code: `class BoundedBuffer<T> {
    private final Queue<T> queue = new LinkedList<>();
    private final int capacity;

    public BoundedBuffer(int capacity) { this.capacity = capacity; }

    public synchronized void put(T item) throws InterruptedException {
        while (queue.size() == capacity) wait();  // full → block
        queue.offer(item);
        notifyAll();   // wake sleeping consumers
    }

    public synchronized T take() throws InterruptedException {
        while (queue.isEmpty()) wait();  // empty → block
        T item = queue.poll();
        notifyAll();   // wake sleeping producers
        return item;
    }
}`
      },
      {
        heading: "Modern alternative — BlockingQueue",
        code: `// java.util.concurrent.BlockingQueue — all the wait/notify logic built in
BlockingQueue<String> buffer = new LinkedBlockingQueue<>(10);

// Producer — blocks if full
buffer.put("item");
buffer.offer("item", 1, TimeUnit.SECONDS); // timed variant

// Consumer — blocks if empty
String item = buffer.take();
String item = buffer.poll(1, TimeUnit.SECONDS); // timed variant

// Implementations:
// LinkedBlockingQueue  — optionally bounded, linked nodes
// ArrayBlockingQueue   — bounded, array-backed, fair option
// PriorityBlockingQueue— unbounded, priority-ordered (no blocking put)
// SynchronousQueue     — zero capacity: put blocks until take called`
      },
      {
        heading: "sleep() vs wait()",
        table: {
          headers: ["Aspect", "Thread.sleep(ms)", "object.wait()"],
          rows: [
            ["Releases monitor lock", "❌ Keeps the lock", "✅ Releases the lock"],
            ["Woken by", "Timer expiry only", "notify() / notifyAll() or timeout"],
            ["Requires synchronized", "❌ No", "✅ Must hold lock (else IllegalMonitorStateException)"],
            ["Can be interrupted", "✅ Yes (InterruptedException)", "✅ Yes (InterruptedException)"],
            ["Use case", "Pause / delay execution", "Conditional wait for state change"]
          ]
        }
      }
    ]
  },

  hashMap: {
    title: "HashMap Internals",
    color: "#facc15",
    icon: "🗂️",
    sections: [
      {
        heading: "Internal structure (Java 8+)",
        content: "HashMap is backed by Node<K,V>[] table — an array of buckets. Each bucket is initially a singly linked list of Node entries. When a chain grows to 8+ nodes AND the table has 64+ entries, the chain is converted to a Red-Black TreeNode for O(log n) worst-case."
      },
      {
        heading: "The put() pipeline step by step",
        code: `// Step 1: compute hash
int h = key.hashCode();

// Step 2: bit spread — mix high bits into low bits
//  reason: many keys share the same lower bits → collisions
int hash = h ^ (h >>> 16);

// Step 3: bucket index — fast because capacity is always power-of-2
int index = (n - 1) & hash;   // equivalent to hash % n

// Step 4: insert or update
Node bin = table[index];
if (bin == null) {
    table[index] = new Node(hash, key, value, null); // no collision
} else {
    // walk chain checking hash equality then key equality
    for (Node e = bin; e != null; e = e.next) {
        if (e.hash == hash && e.key.equals(key)) {
            e.value = value;    // update existing entry
            return;
        }
    }
    tail.next = new Node(hash, key, value, null);   // append
    if (++chainLength >= TREEIFY_THRESHOLD)         // >= 8
        treeifyBin(table, index);
}
if (++size > threshold) resize();  // threshold = capacity * 0.75`
      },
      {
        heading: "Key parameters",
        table: {
          headers: ["Parameter", "Default", "Purpose"],
          rows: [
            ["Initial capacity", "16", "Number of buckets at creation (must be power of 2)"],
            ["Load factor", "0.75", "Resize triggered when size / capacity ≥ 0.75"],
            ["TREEIFY_THRESHOLD", "8", "Chain length that triggers Red-Black Tree conversion"],
            ["UNTREEIFY_THRESHOLD", "6", "Tree converts back to list on shrink"],
            ["MIN_TREEIFY_CAPACITY", "64", "Table size minimum before treeifying a bin"]
          ]
        }
      },
      {
        heading: "Resize / Rehash",
        content: "When load factor is exceeded, capacity doubles (always stays power-of-2). Each entry is re-bucketed using (newCapacity - 1) & hash. Because capacity doubled, each entry either stays at the original index or moves to index + oldCapacity — no full hash recomputation needed, just a single high bit check."
      },
      {
        heading: "Key interview questions",
        bullets: [
          "Why must capacity be a power of 2? → (n-1) & hash == hash % n only when n is power-of-2, and bitwise AND is far faster than modulo",
          "Why h ^ (h >>> 16)? → Spreads high-order bits into low bits to reduce bucket collisions when hashCode values only differ in high bits",
          "What happens with null key? → Exactly one null key allowed; always placed in bucket 0 (hash treated as 0)",
          "HashMap vs Hashtable vs ConcurrentHashMap: thread safety and null handling differ significantly",
          "How does Java 8 fix the hash collision DoS attack? → TreeNodes give O(log n) instead of O(n) worst case"
        ]
      }
    ]
  },

  concurrentHashMap: {
    title: "ConcurrentHashMap",
    color: "#22d3ee",
    icon: "🔐",
    sections: [
      {
        heading: "Why not HashMap + synchronized?",
        content: "Hashtable and Collections.synchronizedMap() serialize ALL operations — only one thread can read OR write the entire map at any time. ConcurrentHashMap uses lock striping (bin-level locking) and CAS for empty bins, allowing fully concurrent reads and parallel writes to different bins."
      },
      {
        heading: "Java 8+ architecture",
        bullets: [
          "Backing structure: Node<K,V>[] table — same as HashMap",
          "get() / containsKey(): fully lock-free — table and node.val are volatile",
          "put() to empty bin: CAS instruction — no lock acquired at all (fast path)",
          "put() to non-empty bin: synchronized on bin's head node only",
          "Other bins: completely unaffected — true concurrency",
          "Size: LongAdder-style striped counting (baseCount + CounterCell[])"
        ]
      },
      {
        heading: "put() — CAS fast path + bin locking",
        code: `// Simplified ConcurrentHashMap.putVal() — Java 8
for (;;) {
    Node<K,V>[] tab = table;
    Node<K,V> f = tabAt(tab, i = (n-1) & hash);   // volatile read

    if (f == null) {
        // Empty bin → CAS (no lock — lock-free fast path)
        if (casTabAt(tab, i, null, new Node<>(hash, key, val)))
            break;      // ✅ inserted atomically without any lock
        // CAS failed → another thread wrote first → retry loop
    } else {
        synchronized (f) {   // lock ONLY this ONE bin's head node
            // walk chain or tree, insert or update
            // threads in OTHER bins run freely and concurrently
        }
        if (binCount >= TREEIFY_THRESHOLD) treeifyBin(tab, i);
        break;
    }
}
addCount(1L, binCount);   // LongAdder-style striped size increment`
      },
      {
        heading: "get() — completely lock-free",
        code: `public V get(Object key) {
    Node<K,V>[] tab;  Node<K,V> e;  int n, eh;  K ek;
    int h = spread(key.hashCode());
    if ((tab = table) != null && (n = tab.length) > 0 &&
        (e = tabAt(tab, (n-1) & h)) != null) {  // volatile read
        if ((eh = e.hash) == h) {
            if ((ek = e.key) == key || (ek != null && key.equals(ek)))
                return e.val;    // e.val is volatile — always fresh
        }
        // ... tree or chain traversal
    }
    return null;
}
// Zero locking — reads never block writes, writes never block reads`
      },
      {
        heading: "Comparison",
        table: {
          headers: ["Aspect", "HashMap", "Hashtable", "ConcurrentHashMap"],
          rows: [
            ["Thread-safe", "❌", "✅ (whole map lock)", "✅ (bin-level + CAS)"],
            ["Null key/value", "✅ 1 null key", "❌", "❌ NPE"],
            ["Read locking", "N/A", "Whole map", "Lock-free (volatile)"],
            ["Write locking", "N/A", "Whole map", "CAS or single bin"],
            ["Iteration", "Fail-fast", "Fail-fast", "Weakly consistent"],
            ["size() accuracy", "Exact", "Exact", "Approximate (striped)"]
          ]
        }
      }
    ]
  },

  collections: {
    title: "Java Collections Framework",
    color: "#a78bfa",
    icon: "📚",
    sections: [
      {
        heading: "Hierarchy overview",
        content: "The JCF provides a unified architecture of interfaces and implementations. The root is Iterable → Collection → List / Set / Queue. Map is a separate hierarchy (does not extend Collection). Since Java 21, SequencedCollection / SequencedSet / SequencedMap add standardised first/last/reversed access."
      },
      {
        heading: "List — ordered, duplicates allowed",
        table: {
          headers: ["Class", "Backed by", "get(i)", "add(end)", "add(mid)", "Best for"],
          rows: [
            ["ArrayList", "Dynamic array", "O(1)", "O(1) amortised", "O(n)", "Random access, iteration"],
            ["LinkedList", "Doubly-linked list", "O(n)", "O(1)", "O(1) given node", "Frequent insert/delete at ends"],
            ["Vector", "Sync array", "O(1)", "O(1)", "O(n)", "Legacy — prefer ArrayList"]
          ]
        }
      },
      {
        heading: "Set — no duplicates",
        table: {
          headers: ["Class", "Backed by", "Order", "Sorted", "Null", "add/contains"],
          rows: [
            ["HashSet", "HashMap", "None", "No", "1 null", "O(1)"],
            ["LinkedHashSet", "HashMap + linked list", "Insertion order", "No", "1 null", "O(1)"],
            ["TreeSet", "Red-Black Tree", "Sorted by comparator", "Yes", "❌", "O(log n)"]
          ]
        }
      },
      {
        heading: "Map — key→value, no duplicate keys",
        table: {
          headers: ["Class", "Order", "Null key", "Thread-safe", "get/put"],
          rows: [
            ["HashMap", "None", "1 null", "❌", "O(1)"],
            ["LinkedHashMap", "Insertion / access order", "1 null", "❌", "O(1)"],
            ["TreeMap", "Key-sorted", "❌", "❌", "O(log n)"],
            ["Hashtable", "None", "❌", "✅ legacy", "O(1)"],
            ["ConcurrentHashMap", "None", "❌", "✅", "O(1)"]
          ]
        }
      },
      {
        heading: "Queue / Deque",
        table: {
          headers: ["Class", "Bounded", "Blocking", "Use case"],
          rows: [
            ["ArrayDeque", "No", "No", "Stack or Queue, faster than Stack/LinkedList"],
            ["PriorityQueue", "No", "No", "Min-heap priority processing"],
            ["LinkedBlockingQueue", "Optional", "Yes", "Classic producer-consumer"],
            ["ArrayBlockingQueue", "Yes (fixed)", "Yes", "Bounded producer-consumer"],
            ["SynchronousQueue", "0 capacity", "Yes", "Direct thread-to-thread handoff"]
          ]
        }
      },
      {
        heading: "Java 21 — SequencedCollection (JEP 431)",
        code: `// New interfaces added to existing types
interface SequencedCollection<E> extends Collection<E> {
    E getFirst();             E getLast();
    void addFirst(E e);       void addLast(E e);
    E removeFirst();          E removeLast();
    SequencedCollection<E> reversed(); // live view — O(1)
}
// Before Java 21 — inconsistent:
list.get(0);              // ArrayList
deque.peekFirst();        // Deque
sortedSet.first();        // SortedSet
// After Java 21 — unified:
collection.getFirst();    // works on List, Deque, LinkedHashSet, ...`
      }
    ]
  },

  streams: {
    title: "Java Stream API",
    color: "#22d3ee",
    icon: "🌊",
    sections: [
      {
        heading: "What is a Stream?",
        content: "A Stream<T> is a lazy pipeline of elements from a source. Unlike collections, streams don't store data — they describe a computation. Nothing executes until a terminal operation is called. This laziness enables short-circuit optimisations (e.g. limit, findFirst can stop processing early)."
      },
      {
        heading: "Three parts of every pipeline",
        code: `list.stream()                       // 1. Source
     .filter(p -> p.age >= 18)        // 2. Intermediate ops (LAZY — not run yet)
     .map(Person::getName)
     .sorted()
     // ↑ Nothing has executed — just a pipeline description
     .collect(Collectors.toList());   // 3. Terminal op — triggers everything`
      },
      {
        heading: "Intermediate operations",
        table: {
          headers: ["Operation", "Type", "What it does"],
          rows: [
            ["filter(pred)", "Stateless", "Keep elements matching predicate"],
            ["map(fn)", "Stateless", "1-to-1 transform of each element"],
            ["flatMap(fn)", "Stateless", "1-to-many, flattens Stream<Stream<T>> → Stream<T>"],
            ["peek(fn)", "Stateless", "Side-effect (debugging) without consuming"],
            ["distinct()", "Stateful", "Remove duplicates — must buffer seen elements"],
            ["sorted()", "Stateful", "Full sort — must see ALL elements first"],
            ["limit(n)", "Short-circuit", "Take first n, allows early pipeline termination"],
            ["skip(n)", "Stateful", "Discard first n elements"],
            ["takeWhile(pred)", "Short-circuit", "Java 9: take while predicate holds, then stop"],
            ["dropWhile(pred)", "Stateful", "Java 9: skip while predicate holds, then take all"]
          ]
        }
      },
      {
        heading: "Terminal operations",
        table: {
          headers: ["Operation", "Returns", "Short-circuits?"],
          rows: [
            ["collect(collector)", "R", "No — consumes all"],
            ["toList() (Java 16+)", "List<T>", "No"],
            ["forEach(fn)", "void", "No"],
            ["reduce(id, acc)", "T", "No"],
            ["count()", "long", "No"],
            ["min/max(comp)", "Optional<T>", "No"],
            ["findFirst()/findAny()", "Optional<T>", "✅ Yes"],
            ["anyMatch/allMatch/noneMatch(pred)", "boolean", "✅ Yes"]
          ]
        }
      },
      {
        heading: "collect() — Collectors toolkit",
        code: `import java.util.stream.Collectors;

stream.collect(Collectors.toList())
stream.collect(Collectors.toUnmodifiableList())       // Java 10+
stream.collect(Collectors.toSet())
stream.collect(Collectors.joining(", ", "[", "]"))
stream.collect(Collectors.counting())
stream.collect(Collectors.summingInt(Person::getAge))
stream.collect(Collectors.averagingDouble(Person::getSalary))
stream.collect(Collectors.groupingBy(Person::getDept))  // Map<Dept,List<P>>
stream.collect(Collectors.partitioningBy(p -> p.age > 18)) // Map<Bool,List>
stream.collect(Collectors.toMap(Person::getId, Person::getName))

// Downstream collectors — compose them:
Map<String, Long> countByDept = stream.collect(
    Collectors.groupingBy(Person::getDept, Collectors.counting())
);`
      },
      {
        heading: "Parallel Streams",
        code: `// One method call to parallelise:
list.parallelStream()
    .filter(x -> expensiveCheck(x))
    .map(x -> heavyTransform(x))
    .collect(Collectors.toList());

// Uses ForkJoinPool.commonPool() by default
// ✅ Good for: CPU-intensive stateless ops, large datasets (>10k)
// ❌ Avoid for: I/O ops, stateful ops, shared mutable state,
//              small datasets (overhead outweighs benefit),
//              operations with side effects`
      }
    ]
  },

  java21: {
    title: "Java 21 — Top 3 Features",
    color: "#4ade80",
    icon: "☕",
    sections: [
      {
        heading: "Java 21 LTS — September 19, 2023",
        content: "Java 21 is the first Long-Term Support release since Java 17 (2021). It ships 15 JEPs. Three headline features complete their preview rounds and become full platform features: Virtual Threads (JEP 444), Record Patterns (JEP 440), and Pattern Matching for switch (JEP 441)."
      },
      {
        heading: "Feature 1: Virtual Threads (JEP 444) — Project Loom",
        content: "Virtual threads are JVM-managed lightweight threads. Platform threads map 1:1 to OS threads (~1 MB stack each). Virtual threads are multiplexed many-to-few onto a small pool of carrier OS threads. On a blocking call, the virtual thread is unmounted (carrier thread freed), then remounted when unblocked."
      },
      {
        heading: "Virtual Threads — code",
        code: `// Before: bounded thread pool = bounded concurrency
ExecutorService pool = Executors.newFixedThreadPool(200);

// Java 21: one virtual thread per task — millions of tasks
try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
    for (int i = 0; i < 1_000_000; i++) {
        exec.submit(() -> {
            callDatabase();   // blocks virtually, not OS-level
        });
    }
}

Thread.ofVirtual().start(() -> doWork());
Thread.ofVirtual().name("worker-", 1).start(task);

// Key insight: NOT faster per task — allows far MORE concurrent tasks
// Best for: I/O-bound workloads (DB calls, HTTP requests, file ops)
// Still use platform threads for: CPU-intensive, pinning-prone work`
      },
      {
        heading: "Feature 2: Pattern Matching for switch + Record Patterns (JEP 441 + 440)",
        code: `sealed interface Shape permits Circle, Rectangle, Triangle {}
record Circle(double r)              implements Shape {}
record Rectangle(double w, double h) implements Shape {}
record Triangle(double b, double h)  implements Shape {}

// Java 21: type check + deconstruct + guard in ONE expression
static double area(Shape s) {
    return switch (s) {
        case Circle(double r)              -> Math.PI * r * r;
        case Rectangle(double w, double h) -> w * h;
        case Triangle(double b, double h)
            when b > 0 && h > 0            -> 0.5 * b * h;
        // Compiler verifies exhaustiveness because Shape is sealed ✅
    };
}

// Null-safe switch (Java 21):
String desc = switch (obj) {
    case null       -> "null";
    case Integer i  -> "int=" + i;
    case String s when s.isEmpty() -> "empty string";
    case String s   -> "string=" + s;
    default         -> "other";
};`
      },
      {
        heading: "Feature 3: Sequenced Collections (JEP 431)",
        content: "Java 21 adds three new interfaces: SequencedCollection, SequencedSet, and SequencedMap. These standardise first/last element access and reversed-view operations across all ordered collections — fixing a long-standing API inconsistency."
      },
      {
        heading: "Sequenced Collections — code",
        code: `// Before Java 21 — different API for every collection type:
list.get(0);                      // ArrayList
deque.peekFirst();                 // LinkedList as Deque
sortedSet.first();                 // TreeSet
linkedHashMap.entrySet()
    .iterator().next().getValue(); // LinkedHashMap — verbose!

// After Java 21 — unified SequencedCollection API:
collection.getFirst();   // works on List, Deque, LinkedHashSet
collection.getLast();
collection.addFirst(e);
collection.addLast(e);
collection.removeFirst();
collection.reversed();   // live reversed view — O(1), no copy!

// SequencedMap:
map.firstEntry();   // Map.Entry<K,V>
map.lastEntry();
map.putFirst(k, v);
map.reversed();     // SequencedMap reversed view`
      },
      {
        heading: "Other notable Java 21 features",
        bullets: [
          "Structured Concurrency (Preview, JEP 453): StructuredTaskScope groups child threads — cancel all if one fails",
          "Scoped Values (Preview, JEP 446): immutable, thread-local-like values for virtual threads (replaces ThreadLocal pattern)",
          "String Templates (Preview, JEP 430): STR.\"Hello \\{name}, you are \\{age} years old\" — safe interpolation",
          "Unnamed Patterns _ (Preview, JEP 443): discard unwanted pattern bindings with underscore",
          "Generational ZGC (JEP 439): ZGC gains generational collection for better throughput",
          "Unnamed Classes & Instance Main Methods (Preview, JEP 445): hello world without class/public/static boilerplate"
        ]
      }
    ]
  },

  oopPillars: {
    title: "4 Pillars of OOP",
    color: "#f43f5e",
    icon: "🏛️",
    sections: [
      {
        heading: "Overview",
        content: "Object-Oriented Programming rests on four foundational principles. Together they enable modular, extensible, and maintainable software design: Encapsulation (hide data), Inheritance (reuse code), Polymorphism (many forms, one interface), and Abstraction (hide complexity)."
      },
      {
        heading: "1. Encapsulation — bundle data with behaviour",
        content: "Encapsulation bundles fields (state) and methods (behaviour) into a single class and restricts direct access using access modifiers. The class exposes a controlled public API while keeping implementation details private."
      },
      {
        heading: "Encapsulation — code",
        code: `public class BankAccount {
    private double balance;   // ✅ hidden — no direct external write
    private String pin;       // ✅ hidden

    public void deposit(double amount) {
        if (amount <= 0) throw new IllegalArgumentException("Must be > 0");
        balance += amount;          // validation enforced at write point
    }
    public void withdraw(double amount) {
        if (amount > balance) throw new IllegalStateException("Insufficient");
        balance -= amount;
    }
    public double getBalance() { return balance; }  // read-only view
    public boolean checkPin(String input) {
        return pin.equals(input);   // never expose actual pin value
    }
}
// Benefit: invariant "balance ≥ 0" is always maintained
// Internals can change completely without breaking callers`
      },
      {
        heading: "2. Inheritance — build on what exists",
        content: "Inheritance allows a subclass to acquire fields and methods from its superclass. The subclass IS-A superclass. It enables code reuse and models real-world hierarchies. Java supports single inheritance of classes but multiple inheritance of interfaces."
      },
      {
        heading: "Inheritance — code",
        code: `class Animal {              // superclass
    protected String name;
    void eat()   { System.out.println(name + " eats"); }
    void sleep() { System.out.println(name + " sleeps"); }
}
class Dog extends Animal {  // subclass — inherits eat() and sleep()
    void bark() { System.out.println("Woof!"); }
}
class Cat extends Animal {
    @Override                // customise parent behaviour
    void eat() {
        System.out.println(name + " eats fish");
        // super.eat();  // call parent version if needed
    }
    void meow() { System.out.println("Meow!"); }
}
// DRY: eat() fixed once in Animal → all subclasses benefit
// Liskov Substitution: anywhere Animal is expected, Dog/Cat works`
      },
      {
        heading: "3. Polymorphism — one interface, many forms",
        content: "Polymorphism allows objects of different types to be treated uniformly via a common supertype reference. The JVM dispatches to the correct overridden method at runtime using a vtable lookup. This is the foundation of the Open/Closed Principle."
      },
      {
        heading: "Polymorphism — code",
        code: `abstract class Animal { abstract void speak(); }
class Dog   extends Animal { @Override void speak() { print("Woof!"); } }
class Cat   extends Animal { @Override void speak() { print("Meow!"); } }
class Bird  extends Animal { @Override void speak() { print("Tweet!"); } }
class Snake extends Animal { @Override void speak() { print("Hiss!"); } }

// ONE loop handles ALL current AND future animals — Open/Closed ✅
List<Animal> zoo = List.of(new Dog(), new Cat(), new Bird(), new Snake());
zoo.forEach(Animal::speak);  // Woof! Meow! Tweet! Hiss!
// JVM vtable dispatch: runtime type checked → correct override called

// The anti-pattern (violates Open/Closed, brittle):
if (a instanceof Dog)   ((Dog)  a).bark();
else if (a instanceof Cat) ((Cat) a).meow();
// Adding Snake requires editing this method ← fragile`
      },
      {
        heading: "4. Abstraction — show what, hide how",
        content: "Abstraction hides complex implementation details, exposing only the essential interface. In Java achieved via abstract classes (partial implementation) and interfaces (pure contract). Program to interfaces, not implementations — enables loose coupling and easy swappability."
      },
      {
        heading: "Abstraction — code",
        code: `// Interface — pure contract (no state, no implementation)
interface PaymentGateway {
    PaymentResult charge(String cardToken, long amountCents);
    RefundResult  refund(String transactionId);
}

// Multiple implementations behind the same interface
class StripeGateway  implements PaymentGateway { /* Stripe API */  }
class PaypalGateway  implements PaymentGateway { /* PayPal API */  }
class SquareGateway  implements PaymentGateway { /* Square API */  }

// Caller — knows NOTHING about Stripe, PayPal, or Square
class OrderService {
    private final PaymentGateway gateway; // reference type = interface

    OrderService(PaymentGateway gateway) { this.gateway = gateway; }

    void placeOrder(Order order) {
        PaymentResult result = gateway.charge(
            order.getCardToken(), order.getTotal()
        );
        // works with ANY gateway — swap with zero code change
    }
}
// In production: new OrderService(new StripeGateway())
// In tests:      new OrderService(new MockGateway())`
      }
    ]
  },

  overloadOverride: {
    title: "Overloading vs Overriding",
    color: "#818cf8",
    icon: "⚖️",
    sections: [
      {
        heading: "Core distinction",
        table: {
          headers: ["Aspect", "Overloading", "Overriding"],
          rows: [
            ["Also called", "Compile-time polymorphism", "Runtime polymorphism"],
            ["Resolved at", "Compile time (javac)", "Runtime (JVM vtable)"],
            ["Class required", "Same class", "Superclass + subclass"],
            ["Method name", "Same", "Same"],
            ["Parameters", "Must differ (type/count/order)", "Must be identical"],
            ["Return type", "Can differ freely", "Same or covariant"],
            ["@Override", "Not applicable", "Strongly recommended"],
            ["Access modifier", "Can differ", "Cannot be more restrictive"],
            ["Exceptions", "No restriction", "Cannot add new checked exceptions"],
            ["static methods", "Can be overloaded", "Cannot be overridden (method hiding)"],
            ["private methods", "Can be overloaded", "Cannot be overridden (not inherited)"],
            ["final methods", "Can be overloaded", "Cannot be overridden"]
          ]
        }
      },
      {
        heading: "Overloading — compile-time resolution",
        code: `class Printer {
    void print(String s)             { out.println(s); }
    void print(int n)                { out.println(n); }
    void print(double d)             { out.println(d); }
    void print(String s, int times)  {
        for (int i = 0; i < times; i++) out.println(s);
    }
    // ❌ NOT valid — return type alone is not enough:
    // int print(String s) { return 0; } // compile error!
}

Printer p = new Printer();
p.print("Hello");     // → print(String)     resolved at COMPILE TIME
p.print(42);          // → print(int)         resolved at COMPILE TIME
p.print(3.14);        // → print(double)      resolved at COMPILE TIME
p.print("Hi", 3);     // → print(String, int) resolved at COMPILE TIME`
      },
      {
        heading: "Overriding — runtime dispatch via vtable",
        code: `abstract class Animal {
    abstract void speak();
    String describe() { return "I am a " + getClass().getSimpleName(); }
}
class Dog  extends Animal { @Override void speak() { print("Woof!"); } }
class Cat  extends Animal { @Override void speak() { print("Meow!"); } }

// Reference type = Animal   Runtime type = Dog or Cat
Animal a = new Dog();       // compile type: Animal, runtime type: Dog
a.speak();                  // JVM checks Dog vtable → "Woof!" at RUNTIME

Animal b = new Cat();
b.speak();                  // JVM checks Cat vtable → "Meow!" at RUNTIME

// Valid overriding rules:
// ✅ Same name, same parameter list, same or covariant return type
// ✅ Can reduce access restriction (protected → public)
// ❌ Cannot reduce more (public → protected is compile error)
// ❌ Cannot add new checked exceptions
// ❌ Cannot override static/final/private methods`
      },
      {
        heading: "Covariant return types (Java 5+)",
        code: `class Animal {
    public Animal create() { return new Animal(); }
}
class Dog extends Animal {
    @Override
    public Dog create() { return new Dog(); }  // ✅ covariant — Dog IS-A Animal
}
Dog d = new Dog();
Dog pup = d.create();  // no cast needed — return type is Dog`
      },
      {
        heading: "Tricky interview edge cases",
        bullets: [
          "Can you overload AND override the same method? Yes — they are independent concepts. A child can overload an inherited method (different params) and also override it (same params).",
          "Static method in child with same signature: this is METHOD HIDING, not overriding. Dispatch is based on reference type at compile time, not runtime type.",
          "Can constructors be overridden? Never — constructors are not inherited. They CAN be overloaded (this() chaining).",
          "final method: Can be overloaded in same class. Cannot be overridden in any subclass.",
          "Autoboxing and widening in overload resolution: widening beats boxing; boxing beats varargs. This is the overload resolution priority order in Java."
        ]
      }
    ]
  }
};
