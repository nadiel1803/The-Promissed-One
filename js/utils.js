export function brl(v) {
  const n = Number(v || 0);
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function onlyDigits(s) {
  return String(s || "").replace(/\D+/g, "");
}

export function fmtDateInputToStr(value) {
  if (!value) return "";
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}

export function fmtTime(v) {
  return String(v || "").padStart(5, "0");
}

export function createEl(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else el.setAttribute(k, v);
  });
  children.forEach(c => el.appendChild(c));
  return el;
}

export function setVisible(el, v) {
  el.style.display = v ? "" : "none";
}

export function uuid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function toItemsPrintDesc(items, produtosMap) {
  const lines = [];
  items.forEach(it => {
    const nome = produtosMap[it.produtoId]?.nome || "Produto";
    const sabores = Array.isArray(it.sabores) ? it.sabores.filter(Boolean) : [];
    const s = sabores.length ? `\n  - Sabores: ${sabores.join(", ")}` : "";
    lines.push(`• ${nome} x${it.quantidade}${s}`);
  });
  return lines.join("\n");
}
