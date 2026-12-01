// Replaces {{name}} and {{pkg}} in docs (text, inline code, code blocks, link URLs) with the
// values from product.json, so the placeholder product name lives in one place.
import { readFileSync } from 'node:fs';

const product = JSON.parse(readFileSync(new URL('../../../product.json', import.meta.url), 'utf8'));
const swap = (s) => s.replaceAll('{{name}}', product.name).replaceAll('{{pkg}}', product.package);

export default function remarkProduct() {
  const walk = (node) => {
    if (typeof node.value === 'string') node.value = swap(node.value);
    if (typeof node.url === 'string') node.url = swap(node.url);
    if (node.children) node.children.forEach(walk);
  };
  return (tree) => walk(tree);
}
