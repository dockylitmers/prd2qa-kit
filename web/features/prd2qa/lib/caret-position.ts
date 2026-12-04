// Styles that decide where text wraps in a textarea, copied to a hidden
// twin to measure where a character sits.
const COPIED = [
  "boxSizing",
  "width",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "fontStyle",
  "fontVariant",
  "fontWeight",
  "fontStretch",
  "fontSize",
  "lineHeight",
  "fontFamily",
  "textAlign",
  "textTransform",
  "textIndent",
  "letterSpacing",
  "wordSpacing",
  "tabSize",
] as const;

/**
 * Where the character at `position` is drawn, from the textarea's top left
 * corner as it scrolls now, and the line's height.
 */
export function caretPosition(textarea: HTMLTextAreaElement, position: number) {
  const style = window.getComputedStyle(textarea);
  const twin = document.createElement("div");
  for (const name of COPIED) twin.style[name] = style[name];
  Object.assign(twin.style, {
    position: "absolute",
    visibility: "hidden",
    top: "0",
    left: "-9999px",
    overflow: "hidden",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
  });
  twin.textContent = textarea.value.slice(0, position);
  const marker = document.createElement("span");
  marker.textContent = textarea.value.slice(position) || ".";
  twin.appendChild(marker);
  document.body.appendChild(twin);
  const fontSize = Number.parseFloat(style.fontSize) || 14;
  const place = {
    top:
      marker.offsetTop +
      (Number.parseFloat(style.borderTopWidth) || 0) -
      textarea.scrollTop,
    left:
      marker.offsetLeft +
      (Number.parseFloat(style.borderLeftWidth) || 0) -
      textarea.scrollLeft,
    height: Number.parseFloat(style.lineHeight) || fontSize * 1.5,
  };
  twin.remove();
  return place;
}
