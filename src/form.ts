import type { Form } from "./routines";

const DUR = "2.8s";
// Ease in and out of each pose: a -> b -> a.
const EASE = `calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" dur="${DUR}" repeatCount="indefinite"`;

/** SVG markup that loops between the two poses (SMIL works in Safari and Chrome). */
export function formAnimation(form: Form, reducedMotion = false): string {
  const [[ax, ay], [bx, by]] = form.head;
  if (reducedMotion) {
    // Still picture of the working pose.
    return (
      form.scene +
      `<circle cx="${bx}" cy="${by}" r="8"/>` +
      form.parts.map((p) => `<path${p.cls ? ` class="${p.cls}"` : ""} d="${p.b}"/>`).join("")
    );
  }
  const head =
    `<circle cx="${ax}" cy="${ay}" r="8">` +
    `<animate attributeName="cx" values="${ax};${bx};${ax}" ${EASE}/>` +
    `<animate attributeName="cy" values="${ay};${by};${ay}" ${EASE}/>` +
    `</circle>`;
  const parts = form.parts
    .map(
      (p) =>
        `<path${p.cls ? ` class="${p.cls}"` : ""} d="${p.a}">` +
        `<animate attributeName="d" values="${p.a};${p.b};${p.a}" ${EASE}/></path>`,
    )
    .join("");
  return form.scene + head + parts;
}
