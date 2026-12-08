// Panelde düz metin olarak yazılan yasal metni okunur HTML'e çevirir:
// boş satır = paragraf, "## " = ara başlık, "- " = madde. Metin React ile kaçışlanır (HTML yorumlanmaz).
import type { ReactNode } from "react";

export function LegalText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const blocks = text.replace(/\r\n?/g, "\n").split(/\n\s*\n/);
  blocks.forEach((b, i) => {
    const lines = b.split("\n").map((l) => l.trim()).filter(Boolean);
    let para: string[] = [];
    let list: string[] = [];
    const flush = (k: string) => {
      if (para.length) out.push(<p key={`${i}p${k}`}>{para.join(" ")}</p>);
      if (list.length)
        out.push(
          <ul key={`${i}l${k}`}>
            {list.map((x, j) => (
              <li key={j}>{x}</li>
            ))}
          </ul>,
        );
      para = [];
      list = [];
    };
    lines.forEach((l, j) => {
      if (l.startsWith("## ")) {
        flush(String(j));
        out.push(<h2 key={`${i}h${j}`}>{l.slice(3)}</h2>);
      } else if (l.startsWith("- ")) {
        if (para.length) flush(`a${j}`);
        list.push(l.slice(2));
      } else {
        if (list.length) flush(`b${j}`);
        para.push(l);
      }
    });
    flush("end");
  });
  return <div className="prose-news prose-legal">{out}</div>;
}
