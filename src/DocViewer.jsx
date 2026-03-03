import { useState } from "react";

function CodeBlock({ code }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div style={{ position: "relative", marginTop: 10, marginBottom: 10 }}>
      <button
        onClick={copy}
        style={{
          position: "absolute", top: 8, right: 8, zIndex: 2,
          padding: "3px 10px", borderRadius: 5, border: "none",
          background: copied ? "#4ade8033" : "#1a2535",
          color: copied ? "#4ade80" : "#4a6080",
          cursor: "pointer", fontSize: 9, fontFamily: "inherit",
          transition: "all 0.2s",
        }}
      >{copied ? "✓ copied" : "copy"}</button>
      <pre style={{
        background: "#060810",
        border: "1px solid #1a2535",
        borderRadius: 10,
        padding: "14px 16px",
        fontSize: 11,
        lineHeight: 1.85,
        color: "#8ab4cc",
        fontFamily: "'JetBrains Mono', monospace",
        overflowX: "auto",
        margin: 0,
        whiteSpace: "pre",
      }}>
        {code.split("\n").map((line, i) => {
          const isComment = line.trim().startsWith("//") || line.trim().startsWith("#");
          const isGood = line.includes("✅");
          const isBad = line.includes("❌");
          const isKw = /\b(class|interface|abstract|extends|implements|public|private|protected|static|final|void|return|new|this|super|synchronized|volatile|import|package|throws|throw|try|catch|finally|for|while|if|else|switch|case|default|break|continue|var|sealed|record|permits)\b/.test(line);
          return (
            <span key={i} style={{
              display: "block",
              color: isComment ? "#2e4a62"
                : isGood ? "#4ade80"
                : isBad ? "#ef4444"
                : "#8ab4cc",
              background: isGood ? "#4ade8008" : isBad ? "#ef444408" : "transparent",
              borderRadius: 2,
            }}>{line}</span>
          );
        })}
      </pre>
    </div>
  );
}

function Table({ headers, rows }) {
  return (
    <div style={{ overflowX: "auto", marginTop: 10, marginBottom: 10 }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} style={{
                padding: "8px 12px", textAlign: "left",
                background: "#0a0f1e", color: "#4a6080",
                borderBottom: "1px solid #1a2535",
                fontFamily: "'JetBrains Mono', monospace",
                fontWeight: 800, fontSize: 10, letterSpacing: 1,
                textTransform: "uppercase",
              }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} style={{ background: ri % 2 === 0 ? "#06080f" : "#080b14" }}>
              {row.map((cell, ci) => (
                <td key={ci} style={{
                  padding: "7px 12px",
                  borderBottom: "1px solid #0f1520",
                  color: cell.startsWith("✅") ? "#4ade80"
                    : cell.startsWith("❌") ? "#ef4444"
                    : cell.startsWith("⚠️") ? "#facc15"
                    : ci === 0 ? "#a0b4c8" : "#4a6080",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11, lineHeight: 1.5,
                }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DocViewer({ doc }) {
  if (!doc) return null;

  return (
    <div style={{
      maxWidth: 820,
      margin: "0 auto",
      padding: "0 0 40px 0",
      fontFamily: "'JetBrains Mono', monospace",
    }}>
      {/* Doc header */}
      <div style={{
        background: `linear-gradient(135deg, ${doc.color}10, #080c18)`,
        border: `1px solid ${doc.color}33`,
        borderRadius: 16,
        padding: "22px 24px",
        marginBottom: 20,
      }}>
        <div style={{ fontSize: 9, color: doc.color + "88", letterSpacing: 3, marginBottom: 6, textTransform: "uppercase" }}>
          Documentation
        </div>
        <h2 style={{
          fontSize: "clamp(18px,3vw,26px)", fontWeight: 800, margin: 0,
          color: doc.color, letterSpacing: -0.5,
        }}>
          {doc.icon} {doc.title}
        </h2>
      </div>

      {/* Sections */}
      {doc.sections.map((sec, si) => (
        <div key={si} style={{
          background: "#06080f",
          border: "1px solid #1a2535",
          borderRadius: 12,
          padding: "16px 18px",
          marginBottom: 10,
        }}>
          <h3 style={{
            fontSize: 12, fontWeight: 800, color: doc.color,
            marginBottom: 10, paddingBottom: 8,
            borderBottom: `1px solid ${doc.color}22`,
          }}>
            {sec.heading}
          </h3>

          {sec.content && (
            <p style={{ fontSize: 12, color: "#4a6080", lineHeight: 1.75, marginBottom: sec.code || sec.bullets || sec.table ? 8 : 0 }}>
              {sec.content}
            </p>
          )}

          {sec.bullets && (
            <ul style={{ paddingLeft: 0, listStyle: "none" }}>
              {sec.bullets.map((b, bi) => (
                <li key={bi} style={{
                  fontSize: 11, color: "#4a6080", lineHeight: 1.65,
                  marginBottom: 5, display: "flex", gap: 8, alignItems: "flex-start",
                }}>
                  <span style={{ color: doc.color + "88", flexShrink: 0, marginTop: 2 }}>›</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          )}

          {sec.code && <CodeBlock code={sec.code} />}

          {sec.table && (
            <Table headers={sec.table.headers} rows={sec.table.rows} />
          )}
        </div>
      ))}
    </div>
  );
}
