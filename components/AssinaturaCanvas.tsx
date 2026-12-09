"use client";
import { useEffect, useRef, useState } from "react";

/** Quadro para desenhar a assinatura com o dedo ou o mouse. Devolve PNG (data URL) ou "" quando vazio. */
export default function AssinaturaCanvas({ onChange }: { onChange: (png: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const tracos = useRef(0);
  const [vazio, setVazio] = useState(true);

  useEffect(() => {
    const c = ref.current!;
    const ajustar = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      const ctx = c.getContext("2d")!;
      ctx.scale(dpr, dpr);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "#10163a";
      tracos.current = 0;
      setVazio(true);
      onChange("");
    };
    ajustar();
    window.addEventListener("orientationchange", ajustar);
    return () => window.removeEventListener("orientationchange", ajustar);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const inicio = (e: React.PointerEvent) => {
    e.preventDefault();
    ref.current!.setPointerCapture(e.pointerId);
    desenhando.current = true;
    ultimo.current = pos(e);
    const ctx = ref.current!.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(ultimo.current.x, ultimo.current.y, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = "#10163a";
    ctx.fill();
  };
  const mover = (e: React.PointerEvent) => {
    if (!desenhando.current || !ultimo.current) return;
    e.preventDefault();
    const p = pos(e);
    const ctx = ref.current!.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(ultimo.current.x, ultimo.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ultimo.current = p;
    tracos.current++;
  };
  const fim = () => {
    if (!desenhando.current) return;
    desenhando.current = false;
    if (tracos.current > 8) {
      setVazio(false);
      onChange(exportar(ref.current!));
    }
  };
  const limpar = () => {
    const c = ref.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    tracos.current = 0;
    setVazio(true);
    onChange("");
  };

  return (
    <div className="ass-quadro">
      <canvas ref={ref} onPointerDown={inicio} onPointerMove={mover} onPointerUp={fim} onPointerCancel={fim} onPointerLeave={fim} />
      {vazio && <span className="ass-dica">Assine aqui com o dedo ou o mouse</span>}
      <div className="ass-linha" />
      <button type="button" className="btn pequeno ass-limpar" onClick={limpar}>Limpar</button>
    </div>
  );
}

/** Recorta o desenho e reduz para no máximo 600 px de largura (PNG leve). */
function exportar(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  const { width: w, height: h } = c;
  const px = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2)
      if (px[(y * w + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 <= x0 || y1 <= y0) return "";
  const m = 8;
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w, x1 + m); y1 = Math.min(h, y1 + m);
  const ew = x1 - x0, eh = y1 - y0, esc = Math.min(1, 600 / ew);
  const o = document.createElement("canvas");
  o.width = Math.round(ew * esc);
  o.height = Math.round(eh * esc);
  o.getContext("2d")!.drawImage(c, x0, y0, ew, eh, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}
